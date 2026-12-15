/**
 * The catalog wizard: list routes, ask one model, write what survives the parser.
 *
 * This is the only place in the package that spends an operator's model quota, so it
 * is built to fail closed: no route or no catalog path means no call, and a call that
 * errors, times out or answers unusably writes nothing.
 *
 * The host services are reached through `ctx.get` and narrowed locally, the same way
 * the surface lock reaches `tools.restrict`: the plugin must not value-import another
 * package at load time.
 *
 * @module dsh-ops/settings/wizard-actions
 */
import path from 'node:path';
import { isMissingToolReader, toolCatalog } from '../adapter/dsh/tools-compat.js';
import { CATALOG_EXECUTORS, loadToolIndex, parseToolIndex } from '../ptc/tool-index.js';
import { dshHome } from '../paths.js';
import { resolveModeConfig } from '../presets/config.js';
import { effectiveMode, resolveMergedConfig } from './merged.js';
import { enumerableHostTools } from './wizard-tools.js';
import { WIZARD_SYSTEM, wizardUserMessage } from './wizard-prompt.js';
import { parseWizardAnswer } from './wizard-parse.js';
import { catalogDocument, readCatalog, resolveCatalogTarget, writeCatalogAtomic } from './wizard-file.js';
import { wizardKey } from './wizard-contract.js';
/** The file the operator's last route is remembered in, under the DSH home. */
const MEMORY = path.join('dsh-ops', 'wizard.json');
/** The catalog the wizard writes when the row names none; also what it then configures. */
export const WIZARD_CATALOG_FILE = 'ops-tools.user.json';
const MAX_PROVIDERS = 20;
const MAX_MODELS = 200;
const DEFAULT_TIMEOUT_MS = 120_000;
const text = (error) => error instanceof Error ? error.message : String(error);
export class WizardActions {
    options;
    running = false;
    constructor(options) { this.options = options; }
    home() { return dshHome(this.options.env ?? process.env); }
    llm() {
        return this.options.llm?.() ?? this.options.context.get?.('llm');
    }
    registry() {
        return this.options.tools?.() ?? this.options.context.get?.('tools');
    }
    settings() {
        return this.options.settings?.() ?? this.options.context.get?.('settings');
    }
    /**
     * The catalog document the `ops-ptc` row is configured to read.
     *
     * A row whose configuration cannot be parsed is reported, not treated as unset: the
     * reader will refuse that row on mount, so silently writing the default document
     * would leave the operator with a file nothing loads and no reason why.
     * @returns the configured value, the parse error, or neither when the row names none.
     */
    targetState() {
        try {
            const merged = resolveMergedConfig(this.options.config?.());
            const value = resolveModeConfig(effectiveMode(merged['ops-ptc'], merged.global, false), 'ops-ptc').toolIndexFile;
            return value === undefined ? {} : { configured: value };
        }
        catch (error) {
            return { error: text(error) };
        }
    }
    /** The configured catalog path, when the row names one and parses. */
    target() { return this.targetState().configured; }
    /** The route the operator used last, when one is remembered. */
    remembered() {
        try {
            const raw = readCatalog(path.join(this.home(), MEMORY));
            if (raw === undefined)
                return undefined;
            const value = JSON.parse(raw);
            return typeof value.provider === 'string' && typeof value.model === 'string'
                ? { provider: value.provider, model: value.model } : undefined;
        }
        catch {
            return undefined;
        }
    }
    /**
     * A promise that only ever rejects, used to bound one model call.
     *
     * `AbortSignal.timeout` is a request, not a guarantee: an AsyncIterable that never
     * returns and never observes the signal would keep the operator's click pending
     * forever. Racing the iteration with this is what makes the deadline real.
     * @param ms - the wall-clock budget.
     * @returns a promise that rejects once the budget expires.
     */
    deadline(ms) {
        let timer;
        const promise = new Promise((_resolve, reject) => {
            timer = setTimeout(() => reject(new Error('the model call timed out after ' + ms + 'ms; nothing was written')), ms);
        });
        // The timer stays referenced while it can still decide the race, and is cleared as
        // soon as the race settles: an unref'd timer would let a hanging stream end the
        // process instead of failing the call.
        return { promise, cancel: () => { if (timer !== undefined)
                clearTimeout(timer); } };
    }
    /**
     * The routes the host will actually serve right now.
     *
     * `run` cannot trust the dropdown: a remote caller can name any provider and model it
     * likes, and spending the operator's quota on a route the host does not offer — or one
     * a row deliberately hid — is exactly the kind of request this check refuses before
     * the first byte is streamed.
     * @returns the offered routes and, when nothing is offered, why.
     */
    async offered() {
        const llm = this.llm();
        const models = [];
        const failures = [];
        if (llm === undefined)
            return { models, failures };
        let providers = [];
        try {
            providers = llm.listProviders();
        }
        catch (error) {
            failures.push(text(error));
        }
        for (const provider of providers.slice(0, MAX_PROVIDERS)) {
            try {
                const listed = await llm.listModels(provider.id);
                for (const model of listed.slice(0, MAX_MODELS)) {
                    models.push({ key: wizardKey(provider.id, model.id), provider: provider.id, model: model.id,
                        label: provider.id + ' · ' + (model.name ?? model.id) });
                }
            }
            catch (error) {
                failures.push(provider.id + ': ' + text(error));
            }
        }
        return { models, failures };
    }
    /**
     * List every route the host offers, plus this row's catalog path.
     * @returns the dropdown contents; an empty list carries the reason.
     */
    async models() {
        const state = this.targetState();
        const target = state.configured;
        const problem = state.error;
        const llm = this.llm();
        if (llm === undefined) {
            return { status: 'unavailable', models: [], note: 'the host model service is unavailable',
                ...(target === undefined ? {} : { target }), ...(problem === undefined ? {} : { problem }) };
        }
        const { models, failures } = await this.offered();
        const last = this.remembered();
        const note = models.length === 0
            ? (failures.length === 0 ? 'no configured provider offers a model' : failures.join('; '))
            : last === undefined ? undefined : 'last used ' + last.provider + ' · ' + last.model;
        return { status: models.length === 0 ? 'unavailable' : 'completed', models,
            ...(note === undefined ? {} : { note }), ...(target === undefined ? {} : { target }),
            ...(last === undefined ? {} : { selected: wizardKey(last.provider, last.model) }),
            // The error travels with the list: without it the page cannot tell "unset" (one
            // click fixes it) from "invalid" (the row refuses to mount until it is fixed).
            ...(problem === undefined ? {} : { problem }) };
    }
    /**
     * Ask one model for catalog entries and write the accepted ones.
     * @param choice - the route the operator picked.
     * @returns what was written, or why nothing was.
     */
    async run(choice) {
        // One run at a time: two cards, two tabs or a double click would otherwise race on
        // the same document, and the loser would silently overwrite the winner's catalog.
        if (this.running)
            return { status: 'failed', message: 'a catalog run is already in progress' };
        this.running = true;
        try {
            return await this.executeRun(choice);
        }
        finally {
            this.running = false;
        }
    }
    /**
     * The body of one run, serialized by {@link run}.
     * @param choice - the route the operator picked.
     * @returns what was written, or why nothing was.
     */
    async executeRun(choice) {
        const home = this.home();
        const state = this.targetState();
        if (state.error !== undefined) {
            return { status: 'failed', message: 'the row configuration must be fixed before a catalog can be written: ' + state.error };
        }
        // An unconfigured row still gets a catalog: the write goes to the default document
        // and `remember` configures the row to read it, so one click leaves a working row
        // instead of a file nobody loads.
        const resolved = resolveCatalogTarget(state.configured ?? WIZARD_CATALOG_FILE, home);
        if ('reason' in resolved)
            return { status: 'failed', message: resolved.reason };
        const llm = this.llm();
        if (llm === undefined)
            return { status: 'unavailable', message: 'the host model service is unavailable' };
        // The dropdown is a convenience, not the permission: check the route against the
        // host's live list before spending anything on it.
        const { models: offered } = await this.offered();
        if (!offered.some(model => model.provider === choice.provider && model.model === choice.model)) {
            return { status: 'failed', message: 'the host does not offer ' + choice.provider + ' · ' + choice.model + ' right now; reopen the list and pick again' };
        }
        const registry = this.registry();
        if (registry === undefined)
            return { status: 'unavailable', message: 'the host tool registry is unavailable' };
        // A host without a catalog reader is unavailable; a reader that throws is a
        // failed enumeration the operator must see as a failure, not as a missing service.
        let definitions;
        try {
            definitions = toolCatalog(registry);
        }
        catch (error) {
            if (isMissingToolReader(error))
                return { status: 'unavailable', message: 'the host tool registry cannot list tools' };
            return { status: 'failed', message: 'the host tool registry could not list its tools' };
        }
        const tools = enumerableHostTools(definitions);
        if (tools.length === 0)
            return { status: 'failed', message: 'this profile publishes no tool a catalog could describe' };
        let answer = '';
        try {
            const budget = this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
            const signal = AbortSignal.timeout(budget);
            // The signal only asks the adapter to stop; an adapter that ignores it, or a
            // transport that never ends the stream, would otherwise hold the card forever.
            // The deadline races the iteration itself, so the call is bounded regardless.
            const chunks = llm.stream({
                provider: choice.provider, model: choice.model,
                system: WIZARD_SYSTEM,
                messages: [{ role: 'user', content: [{ type: 'text', text: wizardUserMessage(tools) }] }],
                maxTokens: 2000, signal,
            });
            const pump = (async () => {
                for await (const chunk of chunks) {
                    if (chunk.type === 'text-delta' && typeof chunk.text === 'string')
                        answer += chunk.text;
                    else if (chunk.type === 'finish') {
                        // The host's own vocabulary: stop and max-tokens both leave usable text (a
                        // truncated answer is caught by the parser, which says so), while tool-calls
                        // means the model ignored the instruction and aborted/error carry a failure.
                        const kind = chunk.reason?.kind;
                        if (kind === 'tool-calls')
                            return 'the model asked for tools instead of writing catalog entries';
                        if (kind === 'aborted' || kind === 'error')
                            return 'the model call ended as ' + kind;
                    }
                }
                return undefined;
            })();
            const deadline = this.deadline(budget);
            let ended;
            try {
                ended = await Promise.race([pump, deadline.promise]);
            }
            finally {
                deadline.cancel();
            }
            if (ended !== undefined)
                return { status: 'failed', message: ended };
        }
        catch (error) {
            return { status: 'failed', message: 'the model call failed: ' + text(error) };
        }
        const parsed = parseWizardAnswer(answer, CATALOG_EXECUTORS);
        if (!parsed.ok)
            return { status: 'failed', message: 'the answer was unusable: ' + parsed.reason };
        // The user document is appended after the bundled one, and the reader refuses a
        // duplicate id with the whole document: writing one would degrade the row to the
        // bundled catalog on the next mount while this run reported success.
        const bundled = new Set(loadToolIndex().entries.map(entry => entry.id));
        const conflicts = parsed.tools.filter(entry => bundled.has(entry.id));
        const toolsToWrite = parsed.tools.filter(entry => !bundled.has(entry.id));
        const discarded = [...parsed.discarded,
            ...conflicts.map(entry => ({ id: entry.id, reason: 'the bundled catalog already uses this id' }))];
        if (toolsToWrite.length === 0) {
            return { status: 'failed', message: 'every proposed entry was refused, so nothing was written', discarded };
        }
        const document = catalogDocument(toolsToWrite);
        let previous;
        try {
            previous = readCatalog(resolved.absolute);
        }
        catch (error) {
            return { status: 'failed', message: 'the existing catalog cannot be read: ' + text(error) };
        }
        if (previous === document) {
            return { status: 'unchanged', message: 'the catalog already matches this answer', file: resolved.relative,
                kept: toolsToWrite.length, discarded };
        }
        try {
            writeCatalogAtomic(resolved.absolute, document, home);
            // Read back through the authoritative parser: the run is only successful when
            // the document the `ops-ptc` row will load is the one that passed validation.
            parseToolIndex(JSON.parse(readCatalog(resolved.absolute) ?? 'null'), 'wizard catalog', 'user');
        }
        catch (error) {
            return { status: 'failed', message: 'the catalog was not written: ' + text(error) };
        }
        // Both follow-up writes are reported, not swallowed: a catalog the row will never
        // read, or a route that cannot be remembered, must not look like a clean success.
        const problems = [this.writeMemory(choice), await this.configureRow().then(error => error).catch((error) => text(error))]
            .filter((problem) => problem !== undefined);
        const written = 'wrote ' + toolsToWrite.length + ' entr' + (toolsToWrite.length === 1 ? 'y' : 'ies') + ' to ' + resolved.relative;
        // A document the row will not read is not a success. The file is on disk and the
        // result still says where, but the status is the failure the operator has to fix.
        return problems.length === 0
            ? { status: 'written', message: written, file: resolved.relative, kept: toolsToWrite.length, discarded }
            : { status: 'failed', message: written + ', but ' + problems.join('; '),
                file: resolved.relative, kept: toolsToWrite.length, discarded };
    }
    /**
     * Remember one route without calling it.
     * @param choice - the route to store.
     * @returns the refreshed list.
     */
    async remember(choice) {
        const problems = [this.writeMemory(choice), await this.configureRow().catch((error) => text(error))]
            .filter((problem) => problem !== undefined);
        const catalog = await this.models();
        // The route was not stored, so this is not a completed call: the page must not show
        // "remembered" for a write the host refused.
        return problems.length === 0 ? catalog
            : { ...catalog, status: 'unavailable', problem: problems.join('; ') };
    }
    /**
     * Store the route the operator used last.
     * @param choice - the route to store.
     * @returns the failure text, or undefined when it was stored.
     */
    writeMemory(choice) {
        try {
            writeCatalogAtomic(path.join(this.home(), MEMORY), JSON.stringify({ provider: choice.provider, model: choice.model }, null, 2) + '\n', this.home());
            return undefined;
        }
        catch (error) {
            return 'the route could not be remembered: ' + text(error);
        }
    }
    /**
     * Point the row at the document the wizard wrote, but only when it names none.
     *
     * Writing the file without this leaves a catalog nothing reads, so the setting is
     * part of the action rather than a separate step the operator has to discover.
     * @returns the failure text, or undefined when the row already reads it or the host
     *   accepted the write.
     */
    async configureRow() {
        if (this.targetState().configured !== undefined)
            return undefined;
        const settings = this.settings();
        if (settings === undefined)
            return 'the host settings service is unavailable, so the row still reads the bundled catalog';
        try {
            await settings.update('dsh-ops', { 'ops-ptc': { toolIndexFile: WIZARD_CATALOG_FILE } });
            return undefined;
        }
        catch (error) {
            return 'the row still reads the bundled catalog: ' + text(error);
        }
    }
}
