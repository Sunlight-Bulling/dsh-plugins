/** Inspect public presentation before publishing a replacement. Inspection is
 * marked by exact context identity and never becomes a provider request. */
import { AsyncLocalStorage } from 'node:async_hooks';
import { buildToolStepSnapshot } from '../adapter/dsh/tools-compat.js';
const probes = new WeakSet();
/** Probe depth per asynchronous execution context, not per process: a probe that
 * is still awaiting a slow handler must not make an unrelated later change look
 * like our own, and a nested assembly must stay attributable to its outermost
 * probe. */
const ambient = new AsyncLocalStorage();
function safeAgentTools(agent) {
    try {
        return agent?.ctx?.get?.('tools');
    }
    catch {
        return undefined;
    }
}
export function isPresentationProbe(context) { return probes.has(context); }
export async function inspectPresentation(prompt, agent, signal, modelSelection, tools) {
    const toolStep = buildToolStepSnapshot(tools ?? safeAgentTools(agent), agent);
    const context = {
        scope: agent,
        agent,
        signal,
        ...(modelSelection === undefined ? {} : { modelSelection }),
        ...(toolStep === undefined ? {} : { toolStep }),
    };
    probes.add(context);
    try {
        return await ambient.run((ambient.getStore() ?? 0) + 1, () => prompt.assemble(context));
    }
    finally {
        probes.delete(context);
    }
}
const activationPresentations = new WeakMap();
/** One read-only mode probe per exact resolve context; never publishes or consumes selection. */
export async function activationIsPtc(prompt, context, tools) {
    let pending = activationPresentations.get(context);
    if (!pending) {
        pending = inspectPresentation(prompt, context.agent, context.signal, context.modelSelection, tools);
        activationPresentations.set(context, pending);
    }
    const assembly = await pending;
    return assembly.tools.length === 1 && assembly.tools[0]?.name === 'run_code'
        && assembly.sections.some(section => section.name === 'tools:ptc-only' && Boolean(section.text.trim()));
}
export async function isNativePresentation(prompt, agent, signal, tools) {
    const assembly = await inspectPresentation(prompt, agent, signal, undefined, tools);
    return !assembly.sections.some(section => section.name === 'tools:ptc-only' && Boolean(section.text.trim()));
}
