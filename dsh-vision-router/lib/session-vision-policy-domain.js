import { z } from 'zod';
import { SESSION_VISION_POLICY_REVISION, parseSessionVisionPolicy, } from './session-vision-policy.js';
const policySchema = z.discriminatedUnion('source', [
    z.object({
        revision: z.literal(SESSION_VISION_POLICY_REVISION),
        enabled: z.boolean(),
        source: z.literal('user'),
    }).strict(),
    z.object({
        revision: z.literal(SESSION_VISION_POLICY_REVISION),
        enabled: z.boolean(),
        source: z.literal('delegation'),
        inheritedFrom: z.string().trim().min(1),
    }).strict(),
]);
/**
 * Plugin-owned Session sidecar. The shape intentionally satisfies DSH's
 * public DomainSpec contract without importing storage-domain at runtime:
 * older Hosts may not mount that optional capability at all.
 */
export const sessionVisionPolicyDomainSpec = {
    name: 'vision_router_session_policy',
    version: 1,
    layout: 'per-record',
    invalidRecords: 'backup-and-skip',
    tables: {
        policies: {
            valueSchema: policySchema,
        },
    },
};
function normalizedSessionId(value) {
    if (typeof value !== 'string' || value.trim() === '') {
        throw new TypeError('session vision policy requires a non-empty session id');
    }
    return value.trim();
}
function storageDomainOf(ctx) {
    // storageDomain is optional across the supported Host window. Reading the
    // Cordis service property without inject() turns capability detection into a
    // hard dependency; Context#get is the non-owning, live lookup seam here.
    try {
        const candidate = ctx.get?.('storageDomain');
        return candidate && typeof candidate.open === 'function' ? candidate : undefined;
    }
    catch {
        return undefined;
    }
}
/**
 * Create a synchronous-read policy store with lazy official DSH sidecar
 * hydration. No storage capability means ordinary volatile operation.
 *
 * Domain ownership is bound to the consumer fiber before any asynchronous open
 * begins. That ordering is deliberate: an HMR/unload racing a slow open must
 * await/close the eventual handle instead of leaving a same-name domain behind
 * in the longer-lived storageDomain facility. Live facility replacement also
 * retires the previous handle before opening against the replacement.
 *
 * Once a storage failure is observed, this store degrades to volatile for the
 * rest of its lifetime. Vision availability must not depend on auxiliary
 * persistence health; a later plugin generation can retry the durable seam.
 */
export function createSessionVisionPolicyRuntimeStore(ctx) {
    const cache = new Map();
    // Distinguish confirmed absence from a cold/unreadable durable policy.
    const verifiedAbsent = new Set();
    let storageSeen = storageDomainOf(ctx) !== undefined;
    const closedDomains = new WeakSet();
    let activeFacility;
    let domainPromise;
    let transition = Promise.resolve();
    const mutationTails = new Map();
    const activeMutations = new Set();
    const hydrationTokens = new Map();
    const pendingReleases = new Map();
    const pendingInitializations = new Map();
    let durableDisabled = false;
    let lifecycleClosed = false;
    let lifecycleBound = false;
    let warned = false;
    // Only subscribers of the affected Session are invalidated. No raw policy,
    // parent ID, or Session data crosses this callback. A caller must read the
    // current authoritative store; the UI carrier still needs Host permission.
    const subscribers = new Map();
    const notify = (key) => {
        if (lifecycleClosed)
            return;
        const listeners = subscribers.get(key);
        if (listeners === undefined)
            return;
        for (const listener of [...listeners]) {
            if (!listeners.has(listener))
                continue;
            // Observers cannot roll back or disrupt a committed permission update.
            try {
                listener();
            }
            catch { }
        }
    };
    const notifyAll = () => {
        for (const key of [...subscribers.keys()])
            notify(key);
    };
    const warnDegraded = (error) => {
        if (warned)
            return;
        warned = true;
        try {
            ctx.logger?.warn?.('vision-router: Session Vision policy persistence unavailable; using process-local fallback: %s', error instanceof Error ? error.message : String(error));
        }
        catch { }
    };
    const markDurabilityFailed = (error) => {
        const changed = !durableDisabled;
        durableDisabled = true;
        warnDegraded(error);
        if (changed)
            notifyAll();
    };
    const closeDomainOnce = async (domain) => {
        const key = domain;
        if (closedDomains.has(key))
            return;
        closedDomains.add(key);
        try {
            await domain.close();
        }
        catch (error) {
            warnDegraded(error);
        }
    };
    const retireActiveDomain = async () => {
        const pending = domainPromise;
        domainPromise = undefined;
        activeFacility = undefined;
        if (pending === undefined)
            return;
        try {
            const domain = await pending;
            if (domain !== undefined)
                await closeDomainOnce(domain);
        }
        catch (error) {
            warnDegraded(error);
        }
    };
    const enqueueRetire = () => {
        transition = transition.then(retireActiveDomain, retireActiveDomain);
        return transition;
    };
    if (typeof ctx.effect === 'function') {
        try {
            ctx.effect(() => {
                lifecycleBound = true;
                return async () => {
                    lifecycleClosed = true;
                    subscribers.clear();
                    pendingReleases.clear();
                    pendingInitializations.clear();
                    verifiedAbsent.clear();
                    // No new durable mutation is admitted after lifecycleClosed flips.
                    // Wait every mutation that was already admitted before closing the
                    // shared domain underneath it.
                    await Promise.allSettled([...activeMutations]);
                    await enqueueRetire();
                };
            }, 'vision-router: Session Vision policy domain lifecycle');
        }
        catch (error) {
            markDurabilityFailed(error);
        }
    }
    const ensureDomainFor = async (facility, allowClosed = false) => {
        if ((lifecycleClosed && !allowClosed) || durableDisabled)
            return;
        if (activeFacility === facility && domainPromise !== undefined)
            return;
        if (domainPromise !== undefined || activeFacility !== undefined) {
            await retireActiveDomain();
        }
        if ((lifecycleClosed && !allowClosed) || durableDisabled)
            return;
        activeFacility = facility;
        let opening;
        opening = facility.open(sessionVisionPolicyDomainSpec)
            .then(async (domain) => {
            if ((lifecycleClosed && !allowClosed)
                || durableDisabled
                || activeFacility !== facility
                || domainPromise !== opening) {
                await closeDomainOnce(domain);
                return undefined;
            }
            return domain;
        })
            .catch((error) => {
            if (domainPromise === opening) {
                domainPromise = undefined;
                activeFacility = undefined;
                markDurabilityFailed(error);
            }
            return undefined;
        });
        domainPromise = opening;
    };
    const openDomain = async (allowClosed = false) => {
        if (!lifecycleBound || (lifecycleClosed && !allowClosed) || durableDisabled)
            return undefined;
        const facility = storageDomainOf(ctx);
        if (facility === undefined)
            return undefined;
        storageSeen = true;
        transition = transition.then(() => ensureDomainFor(facility, allowClosed), () => ensureDomainFor(facility, allowClosed));
        await transition;
        return await domainPromise;
    };
    const table = async (allowClosed = false) => {
        const domain = await openDomain(allowClosed);
        if (domain === undefined)
            return undefined;
        return domain.table('policies');
    };
    const failDurabilityAndRetire = async (error) => {
        markDurabilityFailed(error);
        await enqueueRetire();
    };
    // A missing storage service during a mutation is a durability failure,
    // not proof that the new policy has been persisted. Do not advertise a
    // recovered service as durable after accepting an unpersisted intent.
    // As with a rejected backend write, this generation stays volatile.
    const mutationTable = async () => {
        const handle = await table(true);
        if (handle === undefined && lifecycleBound && !durableDisabled) {
            await failDurabilityAndRetire(new Error('Session Vision policy storage unavailable during mutation'));
        }
        return handle;
    };
    const enqueueMutation = (key, mutate) => {
        if (lifecycleClosed)
            return Promise.resolve();
        const previous = mutationTails.get(key) ?? Promise.resolve();
        let current;
        // Admission is decided above. Once admitted, a mutation must run even if
        // lifecycle shutdown begins while it is queued behind an earlier mutation;
        // the disposer waits activeMutations before retiring the domain.
        current = previous.then(mutate, mutate);
        mutationTails.set(key, current);
        activeMutations.add(current);
        void current.then(() => {
            activeMutations.delete(current);
            if (mutationTails.get(key) === current)
                mutationTails.delete(key);
        }, () => {
            activeMutations.delete(current);
            if (mutationTails.get(key) === current)
                mutationTails.delete(key);
        });
        return current;
    };
    return {
        get canInitializeVolatile() {
            if (storageDomainOf(ctx) !== undefined)
                storageSeen = true;
            return !lifecycleClosed && !storageSeen;
        },
        get durable() {
            return lifecycleBound
                && !lifecycleClosed
                && !durableDisabled
                && storageDomainOf(ctx) !== undefined;
        },
        get(sessionId) {
            return cache.get(normalizedSessionId(sessionId));
        },
        isUnverified(sessionId) {
            const key = normalizedSessionId(sessionId);
            if (storageDomainOf(ctx) !== undefined)
                storageSeen = true;
            return storageSeen && !cache.has(key) && !verifiedAbsent.has(key);
        },
        subscribe(sessionId, invalidate) {
            const key = normalizedSessionId(sessionId);
            if (typeof invalidate !== 'function')
                throw new TypeError('policy invalidation callback required');
            if (lifecycleClosed)
                return () => { };
            let listeners = subscribers.get(key);
            if (listeners === undefined) {
                listeners = new Set();
                subscribers.set(key, listeners);
            }
            // Unique wrapper: two subscriptions of the same function have separate
            // lifetimes; each disposer only removes its own registration.
            const listener = () => invalidate();
            const owned = listeners;
            owned.add(listener);
            return () => {
                owned.delete(listener);
                if (owned.size === 0 && subscribers.get(key) === owned)
                    subscribers.delete(key);
            };
        },
        async hydrate(sessionId) {
            const key = normalizedSessionId(sessionId);
            // A new Agent lifetime cancels a deferred eviction from the old one.
            pendingReleases.delete(key);
            const existing = cache.get(key);
            if (existing !== undefined)
                return existing;
            // A queued delete already removed the live authority. Until it settles,
            // the old disk row is not an admissible source of policy.
            if (mutationTails.has(key))
                return undefined;
            const pending = hydrationTokens.get(key)?.promise;
            if (pending !== undefined)
                return pending;
            const token = {};
            hydrationTokens.set(key, token);
            token.promise = (async () => {
                try {
                    const handle = await table();
                    if (hydrationTokens.get(key) !== token)
                        return cache.get(key);
                    if (handle === undefined)
                        return undefined;
                    const raw = handle.get(key);
                    const policy = parseSessionVisionPolicy(raw);
                    if (hydrationTokens.get(key) !== token)
                        return cache.get(key);
                    if (policy !== undefined) {
                        verifiedAbsent.delete(key);
                        cache.set(key, policy);
                        notify(key);
                    }
                    else if (raw === undefined && !verifiedAbsent.has(key)) {
                        verifiedAbsent.add(key);
                        notify(key);
                    }
                    return cache.get(key);
                }
                catch (error) {
                    await failDurabilityAndRetire(error);
                    return cache.get(key);
                }
                finally {
                    if (hydrationTokens.get(key) === token)
                        hydrationTokens.delete(key);
                }
            })();
            return token.promise;
        },
        release(sessionId) {
            const key = normalizedSessionId(sessionId);
            // A later hydrate cancels deferred cache eviction, not the authority
            // of an automatic write admitted by the previous Agent lifetime.
            pendingInitializations.delete(key);
            hydrationTokens.delete(key);
            pendingReleases.delete(key);
            // The in-process intent is authoritative even while its durable write
            // is queued. Evict only after that write settles, if no replacement
            // Agent or newer mutation reclaimed the record and durability survives.
            if (!this.durable)
                return;
            const evict = () => {
                if (!this.durable)
                    return;
                const absent = verifiedAbsent.delete(key);
                if (cache.delete(key) || absent)
                    notify(key);
            };
            const tail = mutationTails.get(key);
            if (tail === undefined) {
                evict();
                return;
            }
            const token = {};
            pendingReleases.set(key, token);
            void tail.then(() => {
                if (pendingReleases.get(key) !== token)
                    return;
                pendingReleases.delete(key);
                evict();
            }, () => {
                if (pendingReleases.get(key) === token)
                    pendingReleases.delete(key);
            });
        },
        async initializeDurablyIfAbsent(sessionId, policy, guard) {
            const key = normalizedSessionId(sessionId);
            const normalized = parseSessionVisionPolicy(policy);
            if (normalized === undefined)
                throw new TypeError('invalid session vision policy');
            if (!this.durable || lifecycleClosed || mutationTails.has(key) ||
                cache.has(key) || !verifiedAbsent.has(key) || !guard())
                return undefined;
            const token = {};
            pendingInitializations.set(key, token);
            let written;
            let pending;
            const allowed = () => pendingInitializations.get(key) === token &&
                !lifecycleClosed && !durableDisabled &&
                mutationTails.get(key) === pending && !cache.has(key) &&
                verifiedAbsent.has(key) && guard();
            pending = enqueueMutation(key, async () => {
                try {
                    const handle = await mutationTable();
                    if (handle === undefined || !allowed())
                        return;
                    const existing = handle.get(key);
                    if (existing !== undefined) {
                        // A newly observed durable row is not confirmed absence.
                        verifiedAbsent.delete(key);
                        const parsed = parseSessionVisionPolicy(existing);
                        if (parsed !== undefined)
                            cache.set(key, parsed);
                        notify(key);
                        return;
                    }
                    // No live grant before the durable write. User intent can still
                    // publish immediately and queue behind this conditional operation.
                    await handle.put(key, normalized);
                    if (!allowed()) {
                        // Cancel our own provisional row before later queued user writes.
                        await handle.delete(key);
                        return;
                    }
                    verifiedAbsent.delete(key);
                    cache.set(key, normalized);
                    written = normalized;
                    notify(key);
                }
                catch (error) {
                    // A failed write/rollback can leave the durable outcome unknown.
                    // Do not allow route-derived permission on a formerly absent row.
                    if (mutationTails.get(key) === pending && !cache.has(key)) {
                        verifiedAbsent.delete(key);
                        notify(key);
                    }
                    await failDurabilityAndRetire(error);
                }
            });
            try {
                await pending;
                return cache.get(key) === written ? written : undefined;
            }
            finally {
                if (pendingInitializations.get(key) === token)
                    pendingInitializations.delete(key);
            }
        },
        async set(sessionId, policy) {
            if (lifecycleClosed)
                throw new Error('Session Vision policy generation disposed');
            const key = normalizedSessionId(sessionId);
            pendingInitializations.delete(key);
            hydrationTokens.delete(key);
            pendingReleases.delete(key);
            const normalized = parseSessionVisionPolicy(policy);
            if (normalized === undefined)
                throw new TypeError('invalid session vision policy');
            // Publish process-local authority before the first await. A committed
            // model/selection event must affect the next prompt immediately even if
            // sidecar I/O is still settling; delegation still awaits this method and
            // therefore preserves its stronger durability-before-child-release rule.
            verifiedAbsent.delete(key);
            cache.set(key, normalized);
            const pending = enqueueMutation(key, async () => {
                try {
                    // This mutation was admitted before lifecycle close; the disposer
                    // waits it before retiring the domain, so it may finish durable I/O.
                    const handle = await mutationTable();
                    if (handle !== undefined)
                        await handle.put(key, normalized);
                }
                catch (error) {
                    await failDurabilityAndRetire(error);
                }
            });
            // Enqueue the durable write BEFORE observers run. A reentrant observer
            // may request another change; its write must not overtake this one.
            notify(key);
            await pending;
            return normalized;
        },
        async delete(sessionId) {
            if (lifecycleClosed)
                throw new Error('Session Vision policy generation disposed');
            const key = normalizedSessionId(sessionId);
            pendingInitializations.delete(key);
            hydrationTokens.delete(key);
            pendingReleases.delete(key);
            const changed = cache.delete(key) || !verifiedAbsent.has(key);
            verifiedAbsent.add(key);
            const pending = enqueueMutation(key, async () => {
                try {
                    // Same admission rule as set(): pre-close deletes must not be lost.
                    const handle = await mutationTable();
                    if (handle !== undefined)
                        await handle.delete(key);
                }
                catch (error) {
                    await failDurabilityAndRetire(error);
                }
            });
            if (changed)
                notify(key);
            await pending;
        },
    };
}
