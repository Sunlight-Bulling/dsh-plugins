import { getTools } from '../adapter/dsh/tools-compat.js';
import { publicationLeaseState, publicationOwnerLive, publicationRegistration } from './reentry.js';
const scopeMasks = new WeakMap();
/**
 * Attach one controller's dynamic masking predicate to `agent`'s 0.3 host registry slot.
 * Multiple controllers on the same agent share a single `setHosts()` registration.
 */
export function attachHostMask(agent, ownerToken, predicate, materialize) {
    const hostTools = getTools(agent.ctx);
    if (!hostTools || typeof hostTools.setHosts !== 'function' || !publicationOwnerLive(agent.ctx))
        return undefined;
    let existing = scopeMasks.get(agent);
    if (existing) {
        const state = publicationLeaseState(existing.disposeRegistration);
        if (state === 'cancelled' || state === 'failed') {
            scopeMasks.delete(agent);
            existing = undefined;
        }
    }
    if (!existing) {
        const predicates = new Map();
        let source;
        const maskContext = (initial) => {
            let admitted = initial ? new Set(initial.map(def => def.name)) : undefined;
            return {
                baseGet: (target, scope = agent) => source.get(target, scope),
                get admittedNames() {
                    return admitted ??= new Set(source.getAll(agent).map(def => def.name));
                },
            };
        };
        const masked = (name, viewer, maskCtx) => {
            for (const check of predicates.values()) {
                try {
                    if (check(name, viewer, maskCtx))
                        return true;
                }
                catch { /* Fail open: a throwing predicate must not break root reads. */ }
            }
            return false;
        };
        const registry = {
            include(included) {
                source = included;
                return () => { if (source === included)
                    source = undefined; };
            },
            get: (name, viewer) => {
                if (!source)
                    return undefined;
                if (viewer !== undefined && predicates.size > 0 && masked(name, viewer, maskContext()))
                    return undefined;
                return source.get(name, viewer);
            },
            getAll: viewer => {
                if (!source)
                    return [];
                const all = source.getAll(viewer);
                if (viewer === undefined || predicates.size === 0)
                    return all;
                const maskCtx = maskContext(viewer === agent ? all : undefined);
                return all.filter(def => !masked(def.name, viewer, maskCtx));
            },
        };
        const disposeRegistration = materialize(() => publicationRegistration(agent.ctx, () => {
            const current = getTools(agent.ctx);
            if (!current || typeof current.setHosts !== 'function')
                return () => { };
            return current.setHosts(registry);
        }));
        const state = publicationLeaseState(disposeRegistration);
        if (state === 'cancelled' || state === 'failed') {
            disposeRegistration();
            return undefined;
        }
        existing = { predicates, disposeRegistration };
        scopeMasks.set(agent, existing);
    }
    existing.predicates.set(ownerToken, predicate);
    const entry = existing;
    return {
        leaseState: () => publicationLeaseState(entry.disposeRegistration),
        dispose: () => {
            entry.predicates.delete(ownerToken);
            if (entry.predicates.size === 0 && scopeMasks.get(agent) === entry) {
                scopeMasks.delete(agent);
                materialize(() => entry.disposeRegistration());
            }
        },
    };
}
