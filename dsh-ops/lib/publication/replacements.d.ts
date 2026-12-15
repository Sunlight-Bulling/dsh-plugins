/** Scoped replacement controller. Missing counterparts always leave official tools available. */
import type { Context } from '../adapter/dsh/types.js';
import type { PtcServability } from './ptc.js';
import type { PublicationGate } from './types.js';
/**
 * Whether one settled replacement-counterpart value reports a runtime failure that
 * retrying the same call cannot repair (#962). Only Bash preparation stages without a
 * retry remedy qualify: a staging interruption is repaired by the next call, and lifting
 * the shadow for it would flap between two tool sets. The stage is the stable second
 * segment of the model-facing EXECUTOR_UNAVAILABLE text (src/bash-runtime-failure.ts);
 * bash-runtime-incompatible keeps its own complete message without that prefix, so its
 * stage name inside the message is its identifier. PTC Outcome failures carry a structured
 * error object, never this text, so they never classify.
 * @param value - one settled tool-call value.
 * @returns whether the official fallback must be restored for the calling agent.
 */
export declare function unrecoverableCounterpartRuntime(value: unknown): boolean;
/** Product-independent mapping; publication and replacement remain separate choices. */
export interface ReplacementPublication {
    id: string;
    targets: ReadonlyMap<string, string>;
    gate: PublicationGate;
    keepOfficial(): boolean;
    /** PTC projection reachability; absent for native consumers, which keep the old path. */
    ptc?: PtcServability;
}
/** Select the official fallback and its counterpart in the same host resolve. */
export declare function mountReplacements(root: Context, publication: ReplacementPublication): void;
