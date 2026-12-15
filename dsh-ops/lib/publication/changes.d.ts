/** One-shot attribution captured at dispatch entry, before arbitrary event listeners run. */
import type { Context } from '../adapter/dsh/types.js';
/**
 * Unwrap Cordis's listener-failure aggregate down to the one failure it carries.
 *
 * Cordis 4.2.0-alpha.1 let a listener's own error escape `ctx.emit()`. Later
 * Cordis runs every listener, collects the throws and rethrows a single
 * `AggregateError('one or more listeners of event "<name>" failed')` whose
 * `.errors` holds them. A caller that must report *the* failure a listener
 * raised — the deferred-registration contract this package returns to its
 * callers — would otherwise see the wrapper and lose the original identity and
 * message. Only an aggregate that names this event and carries exactly one
 * failure is unwrapped: several failures have no single author to name, so the
 * aggregate is reported as it is.
 * @param error - the value a guarded `emit` threw.
 * @param event - the event name the emit dispatched.
 * @returns the original listener failure, or the value unchanged.
 */
export declare function unwrapListenerFailure(error: unknown, event?: string): unknown;
/**
 * Emit one registry change and report a listener failure as the listener raised it.
 *
 * The wrapper is a transport artefact of the host's event bus, never a result a
 * dsh-ops caller asked for: the publication queue classifies refusals by message
 * and the deferred-registration contract rethrows the original failure, so both
 * must see what the listener actually threw.
 * @param ctx - the context that owns the emit.
 */
export declare function emitToolChange(ctx: Pick<Context, 'emit'>): void;
export declare function toolChangeScopes(): readonly object[] | undefined;
export declare function withToolChange<T>(scopes: readonly object[], action: () => T): T;
/**
 * Every dispatch has its own args array; nested unwrapped mutations receive no
 * attribution.
 *
 * `origin` tells the caller who spoke: `'host'` when the host named a scope in its
 * payload, `'local'` when this package's own {@link withToolChange} window supplied
 * it, and `undefined` when nobody did. The distinction matters because a local
 * declaration is authoritative — the package knows it changed something unrelated to
 * any tracked session — while an unrecognized host scope is host state this row has
 * not admitted yet and must be treated conservatively.
 */
export declare function onToolChange(ctx: Context, callback: (scopes?: readonly object[], origin?: 'host' | 'local') => void): () => void;
