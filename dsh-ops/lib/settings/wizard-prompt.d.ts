/**
 * What the wizard asks the model, as fixed text.
 *
 * The instruction is a constant rather than a user-editable prompt: it encodes the
 * catalog grammar the parser enforces, and a drifted copy of that grammar would make
 * every proposal unparsable. The tool list is the only variable part.
 *
 * @module dsh-ops/settings/wizard-prompt
 */
import type { HostTool } from './wizard-tools.js';
/** The system prompt of one catalog proposal call. */
export declare const WIZARD_SYSTEM: string;
/**
 * The one user message of a proposal call.
 * @param tools - the enumerable host tools of this profile.
 * @returns the message text.
 */
export declare function wizardUserMessage(tools: readonly HostTool[]): string;
