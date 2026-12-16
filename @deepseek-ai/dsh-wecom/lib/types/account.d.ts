/**
 * Check and QR-code binding of the wecom-cli bot that the user's terminal shares, as the operations `ctx.cliAccounts`
 * runs; binding again replaces it.
 */
import type { CliOperationControl } from '@deepseek-ai/dsh-cli-account/types';
import type { WecomAccountState, WecomCommand, WecomOperationKind, WecomPhase } from './types.ts';
type Control = CliOperationControl<WecomAccountState, WecomPhase, WecomCommand>;
/**
 * Carry out one account operation with wecom-cli and publish the authorization each check observes.
 * @param kind - the requested operation.
 * @param control - phase changes, link offers, command runs, and account updates for this operation.
 * @param signal - aborts on cancellation and when the plugin unloads.
 * @returns after the operation finishes.
 * @throws when a command fails, prints an unknown status, or leaves no authorization after a binding.
 */
export declare function perform(kind: WecomOperationKind, control: Control, signal: AbortSignal): Promise<void>;
export {};
//# sourceMappingURL=account.d.ts.map