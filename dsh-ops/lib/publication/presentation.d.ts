import type { Agent, AssembleContext, PromptAssembly, SystemPrompt, ToolActivationContext } from '../adapter/dsh/types.js';
export declare function isPresentationProbe(context: AssembleContext): boolean;
export declare function inspectPresentation(prompt: Pick<SystemPrompt, 'assemble'>, agent: Agent, signal?: AbortSignal, modelSelection?: ToolActivationContext['modelSelection'], tools?: unknown): Promise<PromptAssembly>;
/** One read-only mode probe per exact resolve context; never publishes or consumes selection. */
export declare function activationIsPtc(prompt: Pick<SystemPrompt, 'assemble'>, context: ToolActivationContext, tools?: unknown): Promise<boolean>;
export declare function isNativePresentation(prompt: Pick<SystemPrompt, 'assemble'>, agent: Agent, signal?: AbortSignal, tools?: unknown): Promise<boolean>;
