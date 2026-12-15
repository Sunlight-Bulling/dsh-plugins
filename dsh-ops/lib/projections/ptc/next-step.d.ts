/** Executable next-step recommendations; they describe calls, never replay authority. */
import type { RetryPolicy } from '../../kernel/outcome.js';
import type { CanonicalData } from './outcome.js';
/** What the calling step can execute now, resolved by the dispatching runtime. */
export interface NextStepSurface {
    /** Public tool names the calling step admits. */
    readonly callable: ReadonlySet<string>;
    /** True when the calling scope's sandbox policy forbids every mutation. */
    readonly readOnly: boolean;
}
/** Render the safe continuation token as an explicit, parameter-legal call. */
export declare function continueReading(continuation: string): string | undefined;
/** The generic guard for argument-rejected calls that name no specific recovery. */
export declare const CHANGE_FIRST = "Change the request arguments as the error message describes; an identical request fails identically.";
/** Recommend the concrete call a recoverable failure admits; other guidance stays with the worker. */
export declare function nextStepFor(tool: string, rawArgs: unknown, error: {
    code: string;
    message: string;
    retry: RetryPolicy;
}, data: CanonicalData, surface: NextStepSurface | undefined): string | undefined;
