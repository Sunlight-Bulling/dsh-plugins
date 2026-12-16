import { z } from 'zod';
import { createHash } from 'node:crypto';
/**
 * An ordinary, immutable DSH user/message is the only supported durable
 * format witness for external plugins. DSH forbids external usage of
 * appendPluginRecord and restricts the SessionHeader schema. The witness
 * necessarily costs one short model-visible user message, admitted with the
 * first stable request, but it is replayed and forked with the conversation.
 *
 * Source attribution and exact text+ID format are validated before a witness
 * can authorize projecting old images. Never accept arbitrary user text.
 */
export const STABLE_IMAGE_PROJECTION_WITNESS_V1 = '[DVR image-history format: stable-v1]';
export const STABLE_IMAGE_PROJECTION_WITNESS_V2 = '[DVR image-history format: stable-v2]';
const STABLE_WITNESS_PREFIX = 'vision-router-projection-stable-v1-';
const STABLE_WITNESS_PREFIX_V2 = 'vision-router-projection-stable-v2-';
const STABLE_WITNESS_ID = /^vision-router-projection-stable-v1-[a-f0-9]{40}$/u;
const STABLE_WITNESS_ID_V2 = /^vision-router-projection-stable-v2-[a-f0-9]{40}$/u;
function isDvrSource(source) {
    if (!source || typeof source !== 'object')
        return false;
    const value = source;
    return value.kind === 'plugin:dsh-vision-router' ||
        (value.kind === 'plugin' && value.plugin === 'dsh-vision-router');
}
/** A format witness is trusted only when both its ID family and exact body match. */
export function committedStableProjectionWitnessMode(message) {
    if (!message || typeof message !== 'object')
        return undefined;
    const value = message;
    if (value.role !== 'user' || typeof value.id !== 'string' ||
        !isDvrSource(value.source) || !Array.isArray(value.content) ||
        value.content.length !== 1 || value.content[0]?.type !== 'text')
        return undefined;
    if (STABLE_WITNESS_ID.test(value.id) &&
        value.content[0].text === STABLE_IMAGE_PROJECTION_WITNESS_V1)
        return 'stable';
    if (STABLE_WITNESS_ID_V2.test(value.id) &&
        value.content[0].text === STABLE_IMAGE_PROJECTION_WITNESS_V2)
        return 'stable-v2';
    return undefined;
}
export function isCommittedStableProjectionWitness(message) {
    return committedStableProjectionWitnessMode(message) !== undefined;
}
/**
 * Single authority for all trusted Session image-projection witnesses.
 * DVR-owned projection IDs with an invalid body or shape are not absence of
 * proof: they are contradictory evidence and MUST fail closed. Foreign/user
 * messages cannot claim this authority merely by quoting a marker.
 */
export function inspectCommittedProjectionWitnesses(events) {
    if (!Array.isArray(events))
        return 'unknown';
    let found;
    for (const event of events) {
        if (event?.type !== 'user/message')
            continue;
        const message = event.data;
        if (!message || typeof message !== 'object')
            continue;
        const candidate = message;
        if (!isDvrSource(candidate.source) || typeof candidate.id !== 'string' ||
            !candidate.id.startsWith('vision-router-projection-'))
            continue;
        const mode = committedStableProjectionWitnessMode(message);
        if (!mode || (found !== undefined && found !== mode))
            return 'unknown';
        found = mode;
    }
    return found;
}
export function createStableProjectionWitness(sessionId, source, mode = 'stable') {
    if (!sessionId || !isDvrSource(source))
        throw new TypeError('stable witness needs a DVR-owned source and Session');
    const fingerprint = createHash('sha256').update(sessionId).digest('hex').slice(0, 40);
    return {
        role: 'user',
        id: (mode === 'stable-v2' ? STABLE_WITNESS_PREFIX_V2 : STABLE_WITNESS_PREFIX) + fingerprint,
        source: { ...source },
        content: [{ type: 'text',
                text: mode === 'stable-v2' ? STABLE_IMAGE_PROJECTION_WITNESS_V2 : STABLE_IMAGE_PROJECTION_WITNESS_V1 }],
    };
}
const recordSchema = z.object({
    revision: z.literal(1),
    mode: z.enum(['legacy', 'stable']),
}).strict();
// A separate domain avoids changing the already-shipped Session Vision policy
// schema. Nothing is written to DSH's model-visible Session history.
export const imageProjectionModeDomainSpec = {
    name: 'vision_router_image_projection',
    version: 1,
    layout: 'per-record',
    invalidRecords: 'backup-and-skip',
    tables: {
        modes: { valueSchema: recordSchema },
    },
};
function usableFacility(ctx) {
    try {
        const candidate = ctx.get?.('storageDomain');
        return typeof candidate?.open === 'function' ? candidate : undefined;
    }
    catch {
        return undefined;
    }
}
/**
 * In pinned DSH the inbox is claimed during pre-step and user/message commits
 * only after that waterfall returns. A stray current-turn user/message is not
 * itself proof that a model has ever seen this Session.
 *
 * firstLiveSeq is the immutable construction offset: 0 for a truly fresh
 * Session, >0 for a resumed or seeded one. A fork also supplies a durable
 * inherited cut / seeded header. Unknown lifecycle shapes stay legacy.
 */
export function hasPriorModelHistory(session) {
    try {
        if (session.requestHeader?.() !== undefined)
            return true;
        if (session.header?.isSeeded === true ||
            (typeof session.inheritedEventCount === 'number' && session.inheritedEventCount > 0))
            return true;
        if (typeof session.firstLiveSeq === 'number' && session.firstLiveSeq > 0)
            return true;
        const knownNew = session.firstLiveSeq === 0 && session.header?.isSeeded === false;
        const events = typeof session.snapshotEvents === 'function'
            ? session.snapshotEvents()
            : typeof session.seq === 'number' && typeof session.eventAt === 'function'
                ? Array.from({ length: session.seq }, (_, i) => session.eventAt?.(i))
                : undefined;
        if (!events)
            return true;
        if (events.some(event => event?.type === 'request/header' ||
            event?.type === 'assistant/message' || event?.type === 'tool/result' ||
            event?.type === 'session/end-seed'))
            return true;
        // Imported user-only history with no verified fresh construction offset
        // cannot be safely migrated. Fresh DSH initial input is permitted.
        if (!knownNew && events.some(event => event?.type === 'user/message'))
            return true;
        return false;
    }
    catch {
        return true;
    }
}
/**
 * An unknown Session projection is safe only if neither the currently
 * claimed step nor ANY model-visible committed surface contains image input.
 * Model-visible OCR evidence is also an image-history witness even when the
 * original attachment has been compacted out of the derived surface.
 *
 * Any failure to inspect the authoritative Session log is unsafe: do not
 * convert a storage/read error into "there were no historical images".
 */
export function requiresVerifiedImageProjection(session, currentMessages, blocksContainImage) {
    try {
        const events = session.snapshotEvents?.();
        if (!Array.isArray(events) || !Array.isArray(currentMessages))
            return true;
        const hasVisualEvidence = (candidate) => {
            if (candidate === null || typeof candidate !== 'object')
                return false;
            const message = candidate;
            return (Array.isArray(message.content) && blocksContainImage(message.content)) ||
                (typeof message.id === 'string' &&
                    message.id.startsWith('vision-router-image-evidence-v1-'));
        };
        if (currentMessages.some(hasVisualEvidence))
            return true;
        return events.some((event) => {
            const kind = event?.type;
            const payload = event?.data;
            const candidate = kind === 'user/message' ? payload
                : kind === 'tool/result' || kind === 'assistant/message' ||
                    kind === 'system/message' || kind === 'developer/message'
                    ? payload?.message : undefined;
            return hasVisualEvidence(candidate);
        });
    }
    catch {
        return true;
    }
}
/**
 * The official AgentLoop claims inbox messages BEFORE agent/pre-step runs.
 * Throwing on an unsafe image format without requeuing loses that prompt:
 * the Host's error containment ends the turn, not the claim. Preserve the
 * original identities using the public Inbox.splice, which emits a durable
 * pending-inbox event. Never requeue the transformed pre-step decision,
 * because it contains transient runtime context and synthetic reminders.
 *
 * No wakeup is issued here: an unavailable storage sidecar must not cause
 * an uncontrolled immediate retry/error loop. The queued prompt resumes
 * with the next explicit wake after repair.
 */
export function preserveClaimedMessagesOnBlockedStep(agent, claimed) {
    if (!Array.isArray(claimed) || claimed.length === 0)
        return 0;
    if (typeof agent?.inbox?.splice !== 'function') {
        throw new Error('cannot preserve claimed inputs: Host Agent.inbox.splice is unavailable');
    }
    agent.inbox.splice('next-turn', 0, 0, claimed);
    return claimed.length;
}
/**
 * A Session's text-only image format is selected before its first request and
 * persisted before admitting the resulting model-visible history. A preexisting
 * Session with any committed message or request cannot silently migrate.
 *
 * A missing or unhealthy storageDomain yields 'unknown' for established
 * Sessions. In that state the caller must stop request admission: guessing
 * legacy could silently rewrite a previously stable image-history prefix.
 * Before the very first request, legacy is a safe non-durable fallback.
 */
export function createSessionImageProjectionModeStore(ctx) {
    const cache = new Map();
    // A migration command can append its witness in memory and then fail the
    // required physical Session flush. Until retry confirms durability, this
    // Session must not send ANY new model request with a possibly lost format.
    // The fence outlives Agent disposal within this plugin generation.
    const unverifiedDurability = new Set();
    // Cache mode for every LIVE Session until its Agent is disposed.
    // An arbitrary LRU ceiling is unsafe: an in-flight Host LlmRuntime call
    // holds only sessionId, so evicting its authoritative format between
    // pre-step and twin.stream would silently select the wrong projector.
    // Agent disposal and owner.effect teardown, never unrelated activity,
    // own the lifetime of these mode bindings.
    const rememberMode = (id, mode) => {
        cache.set(id, mode);
    };
    const witnesses = new WeakMap();
    const pending = new Map();
    let open;
    let handle;
    let closed = false;
    let owned = false;
    let warned = false;
    const warn = (error) => {
        if (warned)
            return;
        warned = true;
        ctx.logger?.warn?.('vision-router: image projection storage unavailable; established Sessions require verified format before model admission (%s)', error instanceof Error ? error.name : 'unknown');
    };
    try {
        if (typeof ctx.effect === 'function') {
            ctx.effect(() => {
                owned = true;
                return async () => {
                    closed = true;
                    // An in-flight decision must finish before storage is retired.
                    await Promise.allSettled([...pending.values()]);
                    try {
                        await open;
                    }
                    catch { }
                    const toClose = handle;
                    handle = undefined;
                    if (toClose)
                        await toClose.close();
                    cache.clear();
                    unverifiedDurability.clear();
                };
            }, 'vision-router: durable image projection mode lifecycle');
        }
    }
    catch {
        owned = false;
    }
    // An Agent is the lifetime owner of its Session-side in-memory view. Do
    // not retain a stale ID-level choice after that owner is retired; a future
    // owner with the same ID must rederive its format from durable evidence.
    try {
        ctx.on?.('agent/disposed', (payload) => {
            const agent = payload?.agent;
            const id = agent?.session?.id ?? agent?.id;
            if (typeof id === 'string')
                cache.delete(id);
        });
    }
    catch {
        // Older Hosts may not expose this lifecycle event. The bounded LRU still
        // caps retention without weakening the authoritative Session witness.
    }
    const table = async () => {
        if (!owned || closed)
            return undefined;
        if (open === undefined) {
            const facility = usableFacility(ctx);
            if (!facility)
                return undefined;
            open = facility.open(imageProjectionModeDomainSpec)
                .then(domain => {
                handle = domain;
                return domain;
            })
                .catch(error => {
                warn(error);
                // A transient failed open must not permanently poison this owner.
                open = undefined;
                return undefined;
            });
        }
        const domain = await open;
        return domain?.table('modes');
    };
    // One bounded snapshot per live Session object; incremental event
    // publication updates this state without rescanning a long conversation.
    // Each cold-restored/forked Session is a new object and scans its own history
    // once, including inherited events.
    const committedWitnessMode = (session) => {
        if (typeof session !== 'object' || !session)
            return undefined;
        const cached = witnesses.get(session);
        if (cached !== undefined)
            return cached === false ? undefined : cached;
        try {
            const events = session.snapshotEvents?.();
            if (!Array.isArray(events))
                return undefined;
            const found = inspectCommittedProjectionWitnesses(events);
            witnesses.set(session, found ?? false);
            return found;
        }
        catch {
            return undefined;
        }
    };
    const hasCommittedWitness = (session) => committedWitnessMode(session) !== undefined;
    const witnessFor = (session, source) => {
        const id = session.id;
        const mode = typeof id === 'string' ? cache.get(id) : undefined;
        if (typeof id !== 'string' || (mode !== 'stable' && mode !== 'stable-v2') ||
            hasCommittedWitness(session))
            return undefined;
        // An aborted pre-step never commits this deterministic v1/v2 ID.
        return createStableProjectionWitness(id, source, mode);
    };
    const onSessionEvent = (session, event) => {
        if (!session || typeof session !== 'object' || event?.type !== 'user/message')
            return;
        const mode = inspectCommittedProjectionWitnesses([event]);
        if (!mode)
            return;
        const old = witnesses.get(session);
        const nextMode = old && old !== mode ? 'unknown' : mode;
        witnesses.set(session, nextMode);
        if (typeof session.id === 'string') {
            if (nextMode === 'unknown')
                cache.delete(session.id);
            else
                rememberMode(session.id, nextMode);
        }
    };
    const resolve = async (session, requested = true) => {
        const newMode = requested === 'stable-v2'
            ? 'stable-v2' : requested === true ? 'stable' : 'legacy';
        const allowNewStable = newMode !== 'legacy';
        const id = typeof session?.id === 'string' && session.id.trim() !== ''
            ? session.id : undefined;
        const unknownOrLegacy = () => hasPriorModelHistory(session) ? 'unknown' : 'legacy';
        if (!id)
            return unknownOrLegacy();
        if (unverifiedDurability.has(id))
            return 'unknown';
        // The authoritative Session witness survives a deleted sidecar row,
        // disconnected storage service, cold restart, and a fork with new id.
        const witnessedMode = committedWitnessMode(session);
        if (witnessedMode) {
            // A conflicting witness must invalidate every earlier in-process
            // projection choice. Otherwise the Core's safe-text continuation could
            // accidentally consult a stale stable-v1/v2 cache after 'unknown'.
            if (witnessedMode === 'unknown')
                cache.delete(id);
            else
                rememberMode(id, witnessedMode);
            return witnessedMode;
        }
        if (cache.has(id))
            return cache.get(id);
        // A fresh unrequested Session has no old image prefix to migrate. Its
        // first admitted DSH user/message witness is sufficient durability even
        // when the optional sidecar is completely unavailable.
        const firstStableRequest = allowNewStable && !hasPriorModelHistory(session);
        if (pending.has(id))
            return pending.get(id);
        const task = (async () => {
            try {
                const modes = await table();
                if (!modes || closed) {
                    if (closed)
                        return 'unknown';
                    if (firstStableRequest) {
                        rememberMode(id, newMode);
                        return newMode;
                    }
                    if (allowNewStable)
                        warn(new Error('storageDomain missing or unavailable for historical Session'));
                    return unknownOrLegacy();
                }
                const stored = recordSchema.safeParse(modes.get(id));
                if (stored.success) {
                    rememberMode(id, stored.data.mode);
                    return stored.data.mode;
                }
                // A corrupt/unknown persisted row must not be silently replaced.
                if (modes.get(id) !== undefined)
                    return 'unknown';
                const mode = firstStableRequest ? newMode : 'legacy';
                // The ordinary DSH Session witness, not an externally versioned
                // sidecar schema, owns v2. Never write v2 into v1 sidecar records.
                if (mode !== 'stable-v2')
                    await modes.put(id, { revision: 1, mode });
                if (closed)
                    return 'unknown';
                rememberMode(id, mode);
                return mode;
            }
            catch (error) {
                warn(error);
                if (firstStableRequest && !closed) {
                    // The Session witness will be admitted and persisted together with
                    // the first model request. A failed optional sidecar cannot prevent
                    // a genuinely fresh Session from using an opt-in stable format.
                    rememberMode(id, newMode);
                    return newMode;
                }
                return unknownOrLegacy();
            }
        })();
        pending.set(id, task);
        try {
            return await task;
        }
        finally {
            if (pending.get(id) === task)
                pending.delete(id);
        }
    };
    return {
        resolve,
        hasCommittedWitness,
        witnessFor,
        onSessionEvent,
        // A Host with no storageDomain must still keep its default-disabled
        // legacy path; witnessed v1/v2 Sessions remain recoverable from DSH.
        hasStorageFacility() { return usableFacility(ctx) !== undefined; },
        get(id) {
            return typeof id === 'string' && !unverifiedDurability.has(id)
                ? cache.get(id) : undefined;
        },
        isDurabilityUnverified(id) {
            return typeof id === 'string' && unverifiedDurability.has(id);
        },
        markUnverifiedDurability(id) {
            if (typeof id === 'string' && id)
                unverifiedDurability.add(id);
        },
        markVerifiedDurability(id) {
            if (typeof id === 'string')
                unverifiedDurability.delete(id);
        },
        // A released Agent will rehydrate the committed row on its next pre-step.
        release(id) {
            if (typeof id === 'string')
                cache.delete(id);
        },
    };
}
