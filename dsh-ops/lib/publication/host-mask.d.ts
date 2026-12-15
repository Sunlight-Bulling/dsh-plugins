/** Shared per-scope host registry mask for DSH 0.3 Native scopes. */
import type { Agent, ToolDefinition } from '../adapter/dsh/types.js';
import { publicationLeaseState } from './reentry.js';
export interface HostMaskContext {
    /** Base-root lookup without re-entering `ctx.tools.get`. */
    baseGet(name: string, scope?: object): ToolDefinition | undefined;
    /** Names currently admitted by the base root for the masked agent. */
    readonly admittedNames: ReadonlySet<string>;
}
export type HostMaskPredicate = (name: string, viewer: object, maskCtx: HostMaskContext) => boolean;
/**
 * Attach one controller's dynamic masking predicate to `agent`'s 0.3 host registry slot.
 * Multiple controllers on the same agent share a single `setHosts()` registration.
 */
export declare function attachHostMask(agent: Agent, ownerToken: object, predicate: HostMaskPredicate, materialize: <T>(action: () => T) => T): {
    dispose: () => void;
    leaseState: () => ReturnType<typeof publicationLeaseState>;
} | undefined;
