/** Stable opt-in preset entry. Consumers share the same assembler as built-in presets. */
import type { Context } from '../adapter/dsh/types.js';
import { type IntegrationOptions, type IntegrationConfig } from '../consumer/options.js';
import type { ModeId } from '../presets/types.js';
export { diagnose } from './diagnostics.js';
export type { Diagnostic } from './diagnostics.js';
export { registerNativeCapability } from '../discovery/providers.js';
export type { NativeCapability } from '../discovery/providers.js';
export { resolveIntegrationConfig } from '../consumer/options.js';
export type { IntegrationOptions, IntegrationProfile } from '../consumer/options.js';
export declare const name = "dsh-ops-integration";
export declare function apply(ctx: Context, raw: unknown): Promise<void>;
/** Internal resolved-plan entry: global gates suppress capabilities without revalidating saved intent. */
export declare function mountIntegration(ctx: Context, config: IntegrationConfig): Promise<void>;
/**
 * One built-in mode publishes the same read-only diagnosis (#753): the status
 * tool used to exist only behind an external preset row, so a built-in preset
 * session could not see its own scope at all. The gate admits exactly the
 * sessions of this mode without an external preset - the same row the mode's
 * consumer is admitted by - so the two publications never overlap.
 *
 * The mount settles asynchronously on purpose: the listener this registers
 * inside the tools injection has to be on a fiber that resolves after the
 * synchronous apply returns, or the later `agent/created` dispatch never
 * reaches it - the external preset row reaches the same point by awaiting its
 * binding join, which is why only the built-in loop needed this one step.
 */
export declare function mountModeDiagnostics(ctx: Context, mode: ModeId): Promise<void>;
/** Mount inside a preset composition or with an explicit preset id at the host root. */
export declare function integration(options: IntegrationOptions): {
    name: string;
    apply(ctx: Context): Promise<void>;
};
