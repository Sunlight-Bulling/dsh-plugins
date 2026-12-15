/** Marks the "no reader of this shape" outcome so a caller can report it as unavailable, not as a failed read. */
const MISSING_READER = Symbol('dsh-ops.tools.missing-reader');
/** Name the read a host lacks instead of degrading to an empty collection. */
function missingRead(api) {
    const error = new Error(`The host tools service does not expose ${api}; a caller that needs it cannot read the tool registry`);
    error[MISSING_READER] = true;
    return error;
}
/**
 * Whether `error` reports a host that exposes no catalog reader, rather than a
 * reader that was present and failed while enumerating.
 * @param error - the value a catalog read threw.
 * @returns true only for {@link toolCatalog}'s missing-reader outcome.
 */
export function isMissingToolReader(error) {
    return error instanceof Error && error[MISSING_READER] === true;
}
/**
 * The stable service behind Cordis's per-context proxy.
 *
 * `ctx.get('tools')` resolves a fresh proxy in every scope, so the registered
 * bookkeeping must key off the object Cordis wraps or a read from another
 * context would miss the record.
 */
function canonicalService(tools) {
    if (!tools || typeof tools !== 'object')
        return undefined;
    const original = tools[Symbol.for('cordis.original')];
    return original && typeof original === 'object' ? original : tools;
}
/** Conditional registrations our bridge made, per service: the registered-but-unadmitted state. */
const conditional = new WeakMap();
const conditionalOf = (service) => {
    let set = conditional.get(service);
    if (set === undefined) {
        set = new Set();
        conditional.set(service, set);
    }
    return set;
};
function noteConditional(service, def) { conditionalOf(canonicalService(service) ?? service).add(def); }
function forgetConditional(service, def) {
    const key = canonicalService(service);
    const set = key === undefined ? undefined : conditional.get(key);
    if (key === undefined || set === undefined)
        return;
    set.delete(def);
    if (set.size === 0)
        conditional.delete(key);
}
/** Read definitions from the 0.3 registration view, falling back to the public root only when that view is absent. */
function registeredDefinitions(candidate, scope) {
    const registered = candidate.registrations?.getAll;
    if (typeof registered === 'function')
        return registered.call(candidate.registrations, scope);
    if (typeof candidate.getAll === 'function')
        return candidate.getAll(scope);
    throw missingRead('registrations.getAll() or getAll()');
}
/**
 * The registered view without a step: the host's own enumeration plus the
 * conditional definitions our bridge registered. A gated include is invisible
 * to `getAll()`, which is what keeps it out of a step; the legacy
 * `definitions()` listed exactly these registrations.
 */
function registeredDefinitionsWithConditional(candidate, scope) {
    const listed = registeredDefinitions(candidate, scope);
    const key = canonicalService(candidate);
    const extra = [...key === undefined ? [] : conditional.get(key) ?? []].filter(definition => !listed.includes(definition)
        // Reachability comes from the host: an include belongs to the layer that
        // registered it, so `registered()` resolves it for that scope and its
        // descendants only. A sibling scope, or the unscoped view of a scoped
        // registration, must not see it in its enumeration.
        && typeof candidate.registered === 'function' && candidate.registered(definition.name, scope) === definition);
    return extra.length === 0 ? listed : [...listed, ...extra];
}
/**
 * Names this plugin has masked for one scope, keyed by the host tools service.
 *
 * A registry host materializes a replacement as a scope restriction, and a captured
 * `ToolStep` is a snapshot: a step captured before the restriction landed keeps
 * declaring the official tool, so a reader that trusted the snapshot alone would
 * report a hidden tool as admitted until the next capture (#961). The mask set is
 * the controller's own decision — written where it is decided and cleared where it
 * is lifted — so the projection can follow it without a second registry query.
 */
const maskedNamesByService = new WeakMap();
const NO_NAMES = new Set();
/**
 * Record (or replace) the names one scope currently masks.
 * @param tools - the host tools service.
 * @param scope - the masked scope (the Agent).
 * @param names - every name the mask hides; an empty list clears the record.
 * @returns {void}
 */
export function noteMaskedNames(tools, scope, names) {
    const candidate = asCompat(tools);
    const key = canonicalService(candidate);
    if (key === undefined || scope === undefined || scope === null)
        return;
    let byScope = maskedNamesByService.get(key);
    if (byScope === undefined) {
        if (names.length === 0)
            return;
        byScope = new Map();
        maskedNamesByService.set(key, byScope);
    }
    if (names.length === 0)
        byScope.delete(scope);
    else
        byScope.set(scope, new Set(names));
}
/**
 * The names one scope currently masks, as its own controller last decided.
 * @param tools - the host tools service.
 * @param scope - the viewing scope.
 * @returns {ReadonlySet<string>} the masked names, empty when nothing is masked.
 */
export function maskedNames(tools, scope) {
    const candidate = asCompat(tools);
    const key = canonicalService(candidate);
    if (key === undefined || scope === undefined || scope === null)
        return NO_NAMES;
    return maskedNamesByService.get(key)?.get(scope) ?? NO_NAMES;
}
/**
 * Definitions this plugin has withdrawn from its conditional registrations,
 * keyed by the host tools service.
 *
 * A captured `ToolStep` is an admission snapshot: it keeps declaring the entries
 * the host admitted when it was captured, even after this plugin's own
 * conditional registration — an external provider, a mode row — is disposed. The
 * host publishes no reader for "what a step still declares but registration no
 * longer offers", and re-reading the live registry on every resolve is the second
 * admission read the lazy-notification contract forbids (#1103). The withdrawal
 * is the controller's own event, so it is recorded where it happens
 * ({@link registerConditional}'s disposer) and lifted where the exact definition
 * returns: a re-registration clears its own record, and
 * {@link buildToolStepSnapshot} clears every definition a freshly minted snapshot
 * declares. The record holds the withdrawn definition itself, not its name, so it
 * invalidates exactly the snapshots that declared that instance: another scope's
 * registration, or a later instance under the same name, still projects.
 */
const withdrawnByService = new WeakMap();
/** The withdrawal record of one host tools service, or undefined when nothing was withdrawn. */
function withdrawnDefinitions(tools) {
    const key = canonicalService(tools);
    return key === undefined ? undefined : withdrawnByService.get(key);
}
/**
 * Record one conditional definition as withdrawn from the host.
 * @param tools - the host tools service.
 * @param definition - the exact definition the host no longer offers.
 * @returns {void}
 */
function noteWithdrawn(tools, definition) {
    const key = canonicalService(tools);
    if (key === undefined)
        return;
    let withdrawn = withdrawnByService.get(key);
    if (withdrawn === undefined) {
        withdrawn = new WeakMap();
        withdrawnByService.set(key, withdrawn);
    }
    withdrawn.set(definition, true);
}
/**
 * Lift the record of one definition the host offers again, so a live admission is
 * never filtered.
 * @param tools - the host tools service.
 * @param definition - the definition a conditional registration or a fresh snapshot declares.
 * @returns {void}
 */
function clearWithdrawn(tools, definition) {
    withdrawnDefinitions(tools)?.delete(definition);
}
/**
 * Conditional definitions this bridge registered that `scope` can reach.
 *
 * A gated include does not appear in the host's definition enumeration, yet the
 * legacy `definitions()` read listed exactly these registrations — the
 * registered half of registered/admitted/published. Reachability is answered by
 * the host itself (`registered()`), so a sibling scope never inherits another
 * scope's registration.
 * @param tools - the host tools service.
 * @param scope - the viewing agent or preset.
 * @returns the registered-but-unadmitted definitions of the dialect.
 */
export function toolConditionalDefinitions(tools, scope) {
    const candidate = asCompat(tools);
    const key = canonicalService(candidate);
    if (!candidate || key === undefined)
        return [];
    const set = conditional.get(key);
    if (set === undefined)
        return [];
    return [...set].filter(definition => typeof candidate.registered === 'function'
        && candidate.registered(definition.name, scope) === definition);
}
/**
 * Assert the host tools service speaks one of the two supported dialects, and
 * return it typed. A service the adapter cannot recognize has no publishable
 * surface at all: failing here names the two dialects the build bridges, where
 * the old code reached `tools.definitions()` on an alpha.3 host, threw a
 * TypeError from `sourceExists`, and resurfaced from `finish()` as
 * `AggregateError('Publication lifecycle cleanup failed')` (#1084).
 * @param tools - the value `ctx.get('tools')` returned.
 * @returns the same service, narrowed to {@link ToolsServiceCompat}.
 * @throws {Error} names both registry surfaces when neither is present.
 */
export function assertToolDialect(tools) {
    const candidate = asCompat(tools);
    if (candidate && (typeof candidate.registered === 'function' || typeof candidate.definitions === 'function'
        || typeof candidate.include === 'function' || typeof candidate.get === 'function'))
        return candidate;
    throw new Error('The host tools service exposes neither the alpha.3 registry (registered/registrations/include) nor the '
        + 'legacy definition API (definitions/executable/get); dsh-ops cannot publish tools on this host');
}
function asCompat(tools) {
    return tools && typeof tools === 'object' ? tools : undefined;
}
/** Extract `toolStep` on 0.2.3-alpha.3 or `toolSet` on legacy hosts. */
export function executionToolStep(carrier) {
    return carrier?.toolStep ?? carrier?.toolSet;
}
/** Detect the 0.2.3-alpha.3 `ToolsService` surface. */
export function isAlpha3Tools(tools) {
    const candidate = asCompat(tools);
    return typeof candidate?.definitions !== 'function' && typeof candidate?.registered === 'function';
}
/**
 * Resolve the DSH `tools` service from a Cordis context via `ctx.get('tools')`
 * before falling back to `ctx.tools` (needed for injected or bare test contexts).
 */
export function getTools(ctx) {
    if (!ctx || typeof ctx !== 'object')
        return undefined;
    const host = ctx;
    const viaGet = typeof host.get === 'function' ? host.get('tools') : undefined;
    if (viaGet !== undefined)
        return viaGet;
    try {
        return host.tools;
    }
    catch {
        return undefined;
    }
}
/** Resolve the selected root registry without throwing when none is mounted. */
export function safeSelectRoot(tools, scope) {
    const candidate = asCompat(tools);
    if (typeof candidate?.selectBaseRoot === 'function') {
        try {
            return candidate.selectBaseRoot(scope);
        }
        catch {
            return undefined;
        }
    }
    if (typeof candidate?.selectRoot !== 'function')
        return undefined;
    try {
        return candidate.selectRoot(scope);
    }
    catch {
        return undefined;
    }
}
/**
 * Synchronously test whether `scope` currently selects a PTC root registry.
 * Returns `undefined` on legacy hosts lacking `selectRoot`, `false` on Native
 * roots or when `selectRoot` throws, and `true` on PTC roots. Never reads
 * `tools.visible` or `tools.registered`, so it is safe inside `whenSync`.
 */
export function isPtcScopeSync(tools, scope) {
    const candidate = asCompat(tools);
    if (typeof candidate?.selectRoot !== 'function')
        return undefined;
    const root = safeSelectRoot(candidate, scope);
    if (root === undefined || root === null)
        return false;
    return typeof root.renderSdk === 'function' || typeof root.bindings === 'function';
}
/**
 * List tool definitions visible to `scope` (optionally pinned by `stepOrSet`).
 *
 * On 0.3 the registered view (`registrations.getAll`) is the equivalent of the
 * legacy `definitions()` enumeration: it crosses Native and PTC scopes, while
 * `getAll()` only lists the selected root's entries. A missing reader throws so
 * a caller can never mistake an absent API for "this scope publishes nothing".
 * @param tools - the host tools service.
 * @param scope - the viewing agent or preset.
 * @param stepOrSet - a captured ToolStep (0.3) or ResolvedToolSet (0.2).
 * @returns the visible (or step-admitted) definitions.
 * @throws {Error} when the host exposes no definition reader for its dialect.
 */
export function toolDefinitions(tools, scope, stepOrSet) {
    const candidate = asCompat(tools);
    if (!candidate)
        throw missingRead('definitions() or registrations.getAll()');
    if (!isAlpha3Tools(candidate)) {
        if (typeof candidate.definitions === 'function')
            return candidate.definitions(scope, stepOrSet);
        throw missingRead('definitions()');
    }
    if (stepOrSet !== undefined) {
        const step = stepOrSet;
        // A 0.2 resolved set admitted one exact scope; a 0.3 ToolStep names its agent.
        if (step.agent !== undefined && step.agent !== scope)
            return [];
        // A legacy resolved set carries no `declares`; a registry step that also offers a
        // legacy-shaped `view()` projection is still read through its root bindings, so
        // the projection can never replace the admission the host actually declared.
        const legacyView = stepOrSet.view;
        if (typeof legacyView === 'function' && typeof step.declares !== 'function')
            return [...legacyView.call(stepOrSet, scope).values()];
        /** Drop what this plugin's controller decided to hide or withdraw for this scope. */
        const project = (definitions) => {
            const hidden = maskedNames(candidate, scope);
            const withdrawn = withdrawnDefinitions(candidate);
            if (hidden.size === 0 && withdrawn === undefined)
                return definitions;
            return definitions.filter(definition => !hidden.has(definition.name) && withdrawn?.has(definition) !== true);
        };
        const root = safeSelectRoot(candidate, scope);
        if (typeof root?.bindings === 'function') {
            if (typeof root.declaredBy === 'function' && !root.declaredBy(stepOrSet))
                return [];
            // A PTC root binds the scope's registrations for its programs, so its binding
            // list carries the inherited native officials too: the mask this plugin
            // recorded must project through it exactly as it does through declarations.
            return project(root.bindings(scope, stepOrSet));
        }
        if (Array.isArray(step.declarations)) {
            // A ToolStep is the host's own admission snapshot: the host renders a step's
            // declared entries verbatim (`systemPrompt.tools()` reads `declarations`), so a
            // caller holding the step reads the exact same admission. Re-reading the live
            // registry here to "confirm" each entry cost one extra registry query per
            // resolve — on a host with a gated inclusion that is a second admission
            // notification, which the discovery guidance assembly must not produce (#1103
            // lazy-notification contract). The two things the snapshot cannot see are a mask
            // this plugin materialized *after* the capture and a conditional registration it
            // disposed after the capture; both are decisions recorded locally by their
            // controller (see {@link noteMaskedNames} and {@link withdrawnByService}), so
            // the projection follows them without asking the host again.
            return project(step.declarations);
        }
    }
    return registeredDefinitionsWithConditional(candidate, scope);
}
/** The names {@link toolDefinitions} reports, in registry order. */
export function toolNames(tools, scope, stepOrSet) {
    return toolDefinitions(tools, scope, stepOrSet).map(definition => definition.name);
}
/** Look up one registered/visible tool definition across Native and PTC roots. */
export function toolLookup(tools, name, scope) {
    const candidate = asCompat(tools);
    if (!candidate)
        throw missingRead('get() or registered()');
    if (isAlpha3Tools(candidate)) {
        if (typeof candidate.registered !== 'function')
            throw missingRead('registered()');
        return candidate.registered(name, scope);
    }
    // A legacy service without `get()` cannot answer a lookup; say which reader is
    // missing rather than reporting "no such tool".
    if (typeof candidate.get !== 'function')
        throw missingRead('get()');
    return candidate.get(name, scope);
}
/** Resolve the executable tool definition for `name` in `scope` and optional step/set. */
export function toolExecutable(tools, name, scope, stepOrSet) {
    const candidate = asCompat(tools);
    if (!candidate)
        throw missingRead('executable() or registered()');
    if (!isAlpha3Tools(candidate)) {
        // Callability reads a different legacy member than registration; a host
        // without it must not look like "this scope may not call anything".
        if (typeof candidate.executable !== 'function')
            throw missingRead('executable()');
        return candidate.executable(name, scope, stepOrSet);
    }
    if (stepOrSet !== undefined) {
        const step = stepOrSet;
        if (step.agent !== undefined && step.agent !== scope)
            return undefined;
        const legacyView = stepOrSet.view;
        if (typeof legacyView === 'function' && typeof step.declares !== 'function')
            return legacyView.call(stepOrSet, scope).get(name);
        const root = safeSelectRoot(candidate, scope);
        if (typeof root?.binding === 'function') {
            if (typeof root.declaredBy === 'function' && !root.declaredBy(stepOrSet))
                return undefined;
            return root.binding(name, scope, stepOrSet);
        }
        if (typeof candidate.registered !== 'function')
            throw missingRead('registered()');
        const def = candidate.registered(name, scope);
        return def !== undefined && step.declares?.(def) ? def : undefined;
    }
    if (typeof candidate.registered !== 'function')
        throw missingRead('registered()');
    // Without a step, callability is an admission question, not the registered
    // identity. The 0.3 registry consults a gated include twice: `get()` always
    // (the registered view {@link toolLookup} reports, which keeps the third state
    // readable) and `getAll(scope)` only while the condition holds — exactly the
    // entries a model step declares, and what the host itself reads when it names
    // the callable entries of a step-less execution. A caller that asks "may this
    // scope call the tool now" must read that scoped list; the registered answer
    // alone would report an unadmitted conditional as callable.
    const registered = candidate.registered(name, scope);
    if (registered === undefined)
        return undefined;
    if (typeof candidate.getAll !== 'function')
        throw missingRead('getAll()');
    const admitted = candidate.getAll(scope);
    if (!Array.isArray(admitted))
        return undefined;
    return admitted.some(definition => definition.name === name) ? registered : undefined;
}
/**
 * Enumerate the tools a settings catalog may describe.
 *
 * The 0.3 public service (`setHosts`) is read through its root `getAll()` view:
 * the wizard enumerates the deployment's public tool set, and the service is
 * deliberately not asked for its private registrations. Older shapes keep the
 * legacy `definitions()` enumeration.
 * @param tools - the host tools service.
 * @returns the catalog-visible definitions.
 * @throws {Error} when the host exposes no enumerable reader.
 */
export function toolCatalog(tools) {
    const candidate = asCompat(tools);
    if (!candidate)
        throw missingRead('definitions() or getAll()');
    if (!isAlpha3Tools(candidate)) {
        if (typeof candidate.definitions === 'function')
            return candidate.definitions();
        // The accepted catalog reader also served a host that exposes only getAll(),
        // before the alpha.3 registration view was required to identify the dialect.
        // Keep that fallback: such a host can enumerate its root view, and reporting
        // it as unreadable would hide a catalogue the operator can still receive.
        if (typeof candidate.getAll === 'function')
            return candidate.getAll();
        throw missingRead('definitions() or getAll()');
    }
    if (typeof candidate.setHosts === 'function' && typeof candidate.getAll === 'function')
        return candidate.getAll();
    return registeredDefinitions(candidate);
}
/**
 * Register a conditionally visible tool across legacy (`register(def, { when })`)
 * and 0.2.3-alpha.3 (`include({ get, getAll })` driven by `whenSync`).
 * `whenSync` must read only in-memory state and `isPtcScopeSync` — never
 * `tools.registered`, `tools.visible`, or `tools.getAll` — to avoid inclusion cycles.
 */
export function registerConditional(tools, def, options) {
    const candidate = asCompat(tools);
    if (isAlpha3Tools(candidate)) {
        if (typeof options?.whenSync === 'function' && typeof candidate.include === 'function') {
            const whenSync = options.whenSync;
            // The 0.2 registry keeps a conditional registration visible to
            // `definitions()` / `get()` and filters it only in a step set
            // (`resolve`/`executable`). The 0.3 registry consults an included source
            // twice: `get()` for the registered view and `getAll()` for the root's
            // entries a `ToolStep` declares. Answering only `get()` therefore restores
            // the third state — registered, not admitted — instead of erasing it, which
            // is what a gated `get()` did: an unadmitted tool simply vanished and a
            // fixture could no longer prove it was registered.
            const service = candidate;
            noteConditional(service, def);
            // Registering the instance again revokes the withdrawal record a previous
            // dispose left behind: the host offers exactly this definition once more, so
            // a projection holding it must show it (the registrar re-publishes one
            // definition after withdrawing it for a `tools/change`).
            clearWithdrawn(service, def);
            const undo = candidate.include({
                get: name => name === def.name ? def : undefined,
                // `scope === undefined` is the unscoped query: the registry asks it while
                // deriving the restrictable name set, where a conditional registration
                // must be nameable (the 0.2 view listed it too). A concrete scope is an
                // admission query and stays gated.
                getAll: scope => scope === undefined || whenSync(scope) ? [def] : [],
            });
            return () => {
                undo();
                forgetConditional(service, def);
                // The snapshot a captured step holds can outlive this registration: record
                // the exact withdrawn instance so the step projection stops declaring it,
                // without asking the host for a second admission read.
                noteWithdrawn(service, def);
            };
        }
        // No synchronous equivalent exists: register unconditionally and keep the
        // async condition out of the host, as the older bridge did.
        return candidate.register(def);
    }
    return options === undefined ? candidate.register(def) : candidate.register(def, options);
}
/**
 * Capture a synthetic `ToolStep`-compatible snapshot for `systemPrompt.assemble()`
 * probes on 0.2.3-alpha.3 so `PtcToolRegistry` renders `tools:ptc-only` and `tools:sdk`.
 */
export function buildToolStepSnapshot(tools, scope) {
    const candidate = asCompat(tools);
    if (!candidate || !isAlpha3Tools(candidate) || typeof candidate.getAll !== 'function')
        return undefined;
    try {
        const declarations = candidate.getAll(scope);
        if (!Array.isArray(declarations))
            return undefined;
        // A freshly minted snapshot is captured from the live registry: everything it
        // declares is offered again, so a withdrawal recorded for those exact instances
        // is stale. Clearing here keeps the minted admission from being filtered by a
        // record that only the snapshots captured before it still need.
        const withdrawn = withdrawnDefinitions(candidate);
        if (withdrawn !== undefined)
            for (const definition of declarations)
                withdrawn.delete(definition);
        const byName = new Map(declarations.map(definition => [definition.name, definition]));
        return {
            agent: scope,
            declarations,
            declares: definition => definition !== undefined && byName.get(definition.name) === definition,
        };
    }
    catch {
        return undefined;
    }
}
/**
 * Read one scope's inherited name view across legacy `view()` and 0.3 `names()`.
 * `undefined` means the host publishes neither reader; it is deliberately not
 * converted into an empty set, which a restriction could mistake for "nothing
 * is restrictable".
 * @param tools - the host tools service.
 * @param scope - the viewing agent or preset.
 * @returns the restrictable (and, when available, known) names, or undefined.
 */
export function toolNameView(tools, scope) {
    const candidate = asCompat(tools);
    if (!candidate)
        return undefined;
    const view = candidate.view?.(scope);
    if (view !== undefined) {
        const restrictable = view.restrictableNames;
        const known = view.knownNames;
        if (restrictable === undefined && known === undefined)
            return undefined;
        return {
            ...restrictable === undefined ? {} : { restrictable },
            ...known === undefined ? {} : { known },
        };
    }
    const names = candidate.names?.(scope);
    if (names === undefined)
        return undefined;
    const restrictable = names.restrictable;
    const known = names.known;
    if (restrictable === undefined && known === undefined)
        return undefined;
    return {
        ...restrictable === undefined ? {} : { restrictable },
        ...known === undefined ? {} : { known },
    };
}
/** Read inherited restrictable tool names across legacy `view()` and alpha.3 `names()`. */
export function toolRestrictableNames(tools, scope) {
    try {
        return toolNameView(tools, scope)?.restrictable;
    }
    catch {
        return undefined;
    }
}
