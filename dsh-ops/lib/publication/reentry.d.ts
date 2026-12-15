/** Registry writes share one refusal window across all rows in a host root. */
import type { Context } from '../adapter/dsh/types.js';
/**
 * Whether a publication owner can still apply effects.
 *
 * A restart keeps the fiber identity but enters Cordis UNLOADING, which refuses
 * new effects: the same liveness rule must gate every registration attempt and
 * every cached controller entry, or a cancelled lease is mistaken for a shadow.
 * @param ctx - the owner context of a planned registration.
 * @returns whether the fiber can still accept effects.
 */
export declare function publicationOwnerLive(ctx: Context): boolean;
export declare function publicationError(error: unknown): string;
export declare function appendReentry(error: unknown): boolean;
/** Admission outcome. Later withdrawal leaves the original readiness verdict intact. */
export type PublicationLeaseState = 'pending' | 'settled' | 'cancelled' | 'failed';
/**
 * Retain the exact scoped registry action and undo. Only a host append refusal
 * is deferred; ordinary errors remain synchronous for lifecycle rollback.
 * A queued registration is not visible/admitted until the host accepts it.
 * Disposed owners return a tracked cancelled lease; readiness never reports success.
 * Cancel before disposing a row so pending work can never revive its context.
 */
export declare function publicationRegistration(ctx: Context, apply: () => (() => void)): () => void;
/**
 * Verdict of one tracked registration handle.
 *
 * Cancellation and failure both look like "not pending" to a boolean, but only
 * `settled` means the host accepted the registration: a cancelled or failed lease
 * never became visible, so a controller must not cache it as a live entity.
 * @param dispose - the handle returned by {@link publicationRegistration}.
 * @returns pending before admission, otherwise the recorded outcome.
 */
export declare function publicationLeaseState(dispose: () => void): PublicationLeaseState;
/**
 * Why a cancelled or failed lease never became live.
 * @param dispose - the handle returned by {@link publicationRegistration}.
 * @returns the recorded rejection error, or a diagnostic for a missing handle.
 */
export declare function publicationLeaseError(dispose: () => void): unknown;
/**
 * Immediate verification must wait for an owed registry write to settle.
 *
 * Only a still-pending registration is reported. Cancelled and failed leases are
 * not pending either, so callers that must distinguish them use
 * {@link publicationLeaseState} rather than treating `false` as "landed".
 * @param dispose - the handle returned by {@link publicationRegistration}.
 * @returns whether the host has not yet accepted this registration.
 */
export declare function publicationPending(dispose: () => void): boolean;
export declare function publicationReady(dispose: () => void): Promise<void>;
