/** Stable, scoped PTC definitions; DSH resolves selection once per model step. */
import type { Agent, Context, ToolActivationContext, ToolDefinition } from '../adapter/dsh/types.js';
import type { ApiName } from '../ptc/config.js';
export { resolvePtcConfig } from '../config.js';
export declare const name = "dsh-ops-ptc";
/**
 * What the PTC projection can serve for one agent.
 *
 * `servable` returns `undefined` until the publisher is attached, and for any
 * agent this consumer does not own: an unknown answer must keep the official
 * tools available rather than hide them. The set contains raw API names the
 * publisher itself would admit for that agent right now.
 */
export interface PtcServability {
    servable(agent: Agent): ReadonlySet<ApiName> | undefined;
    /** The publisher's own per-activation presentation predicate. */
    isPtc(activation: ToolActivationContext): Promise<boolean>;
    /**
     * The pool definitions this row declared for one agent, before conditional
     * admission.
     *
     * The 0.3 registry publishes an unselected pool API only through a conditional
     * inclusion, so both `tools.registered()` and a captured `ToolStep` hide it
     * until the model selects it. A host that dispatches a declared definition
     * while ignoring `when` (#934 shape) still reaches the projection's own
     * deferred-selection answer, and this read names exactly those definitions.
     * @param agent - the agent whose declarations are read.
     * @returns the declared definitions, empty until the row attached for that agent.
     */
    declared(agent: Agent): readonly ToolDefinition[];
}
/** Consumer routing controls; invocation authority always remains host-owned. */
export interface PtcGate {
    guidance?: boolean;
    resident?: boolean;
    dynamic?: boolean;
    /** Replace the loader with exact-name typed discovery. */
    typedDiscovery?: boolean;
    /** Deliver the one-time lesson and program-shape notices as user messages. */
    batching?: boolean;
    /** Emit one structured line per delivered notice; observation only, never context. */
    telemetry?: boolean;
    allows(agent: Agent): boolean;
    watch?(notify: () => void): () => void;
}
export declare function apply(root: Context, rawConfig: unknown, gate?: PtcGate): void;
export declare function mountPtc(root: Context, rawConfig: unknown, gate?: PtcGate): PtcServability;
