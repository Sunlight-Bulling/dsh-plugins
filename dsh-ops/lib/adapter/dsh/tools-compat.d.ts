/**
 * Dual-version adapter for the DSH `tools` service across 0.2.2 / 0.2.3-alpha.2
 * (`definitions` / `executable` / `resolve` / `schemas` / `view` / `{ when }` /
 * `toolSet`) and 0.2.3-alpha.3 (`registered` / `registrations` / `include` /
 * `selectRoot` / `names` / `toolStep`).
 *
 * On 0.2.3-alpha.3, `tools.get()` and `tools.getAll()` read only the selected
 * root registry (so under `PtcToolRegistry`, only `run_code` appears there),
 * whereas `tools.registered()` and `tools.registrations.getAll()` resolve
 * visible tool registrations across both Native and PTC scopes.
 */
import type { ResolvedToolSet, ToolActivationContext, ToolDefinition } from './types.js';
/** Step tool-binding snapshot passed by DSH 0.2.3-alpha.3 (`ToolStep`). */
export interface ToolStepLike {
    readonly agent?: object;
    readonly declarations?: readonly ToolDefinition[];
    declares?(definition: ToolDefinition): boolean;
}
export type ToolStepOrSet = ResolvedToolSet | ToolStepLike;
/** Execution or prompt-assembly context carrying `toolStep` (alpha.3) or `toolSet` (legacy). */
export interface ToolStepCarrier {
    readonly toolStep?: ToolStepLike;
    readonly toolSet?: ResolvedToolSet;
}
export interface SelectedToolRootLike {
    readonly renderSdk?: unknown;
    bindings?(scope: unknown, step: ToolStepOrSet): readonly ToolDefinition[];
    binding?(name: string, scope: unknown, step: ToolStepOrSet): ToolDefinition | undefined;
    declaredBy?(step: ToolStepOrSet): boolean;
}
export interface ToolInclusionRegistry {
    get(name: string, scope?: object): ToolDefinition | undefined;
    getAll(scope?: object): readonly ToolDefinition[];
}
export interface ToolConditionalOptions {
    readonly when?: (activation: ToolActivationContext) => boolean | Promise<boolean>;
    readonly whenSync?: (scope: object) => boolean;
}
export interface ToolsServiceCompat {
    definitions?(scope?: object, toolSet?: ResolvedToolSet): readonly ToolDefinition[];
    executable?(name: string, scope?: object, toolSet?: ResolvedToolSet): ToolDefinition | undefined;
    get?(name: string, scope?: object): ToolDefinition | undefined;
    getAll?(scope?: object): readonly ToolDefinition[];
    registered?(name: string, scope?: object): ToolDefinition | undefined;
    readonly registrations?: {
        getAll?(scope?: object): readonly ToolDefinition[];
    };
    selectBaseRoot?(scope?: object): SelectedToolRootLike | undefined;
    selectRoot?(scope?: object): SelectedToolRootLike | undefined;
    /** Present on the public 0.3 registry service; used to tell it from a bare root. */
    setHosts?(registry: ToolInclusionRegistry): () => void;
    include?(registry: ToolInclusionRegistry): () => void;
    names?(scope?: object): {
        readonly restrictable?: Set<string>;
        readonly known?: Set<string>;
    } | undefined;
    view?(scope?: object): {
        readonly restrictableNames?: Set<string>;
        readonly knownNames?: Set<string>;
    } | undefined;
    register(definition: ToolDefinition, options?: ToolConditionalOptions): () => void;
    /** Legacy 0.2 step admission; absent on the 0.3 registry, which exposes scoped get/getAll only. */
    resolve?(request: ToolActivationContext): Promise<ResolvedToolSet>;
    restrict?(restriction: {
        readonly deny?: readonly string[];
        readonly allow?: readonly string[];
    }): () => void;
    guard?(fn: unknown): () => void;
}
/**
 * One scope's name view. Both sets are optional because a host may publish a
 * view that carries only one of them; a member the view does not publish stays
 * absent instead of being fabricated as an empty set.
 */
export interface ToolNameView {
    readonly restrictable?: ReadonlySet<string>;
    readonly known?: ReadonlySet<string>;
}
/**
 * Whether `error` reports a host that exposes no catalog reader, rather than a
 * reader that was present and failed while enumerating.
 * @param error - the value a catalog read threw.
 * @returns true only for {@link toolCatalog}'s missing-reader outcome.
 */
export declare function isMissingToolReader(error: unknown): boolean;
/**
 * Record (or replace) the names one scope currently masks.
 * @param tools - the host tools service.
 * @param scope - the masked scope (the Agent).
 * @param names - every name the mask hides; an empty list clears the record.
 * @returns {void}
 */
export declare function noteMaskedNames(tools: unknown, scope: object, names: readonly string[]): void;
/**
 * The names one scope currently masks, as its own controller last decided.
 * @param tools - the host tools service.
 * @param scope - the viewing scope.
 * @returns {ReadonlySet<string>} the masked names, empty when nothing is masked.
 */
export declare function maskedNames(tools: unknown, scope?: object): ReadonlySet<string>;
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
export declare function toolConditionalDefinitions(tools: unknown, scope?: object): readonly ToolDefinition[];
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
export declare function assertToolDialect(tools: unknown): ToolsServiceCompat;
/** Extract `toolStep` on 0.2.3-alpha.3 or `toolSet` on legacy hosts. */
export declare function executionToolStep(carrier?: ToolStepCarrier | null): ToolStepOrSet | undefined;
/** Detect the 0.2.3-alpha.3 `ToolsService` surface. */
export declare function isAlpha3Tools(tools: unknown): boolean;
/**
 * Resolve the DSH `tools` service from a Cordis context via `ctx.get('tools')`
 * before falling back to `ctx.tools` (needed for injected or bare test contexts).
 */
export declare function getTools(ctx: unknown): ToolsServiceCompat | undefined;
/** Resolve the selected root registry without throwing when none is mounted. */
export declare function safeSelectRoot(tools: unknown, scope?: object): SelectedToolRootLike | undefined;
/**
 * Synchronously test whether `scope` currently selects a PTC root registry.
 * Returns `undefined` on legacy hosts lacking `selectRoot`, `false` on Native
 * roots or when `selectRoot` throws, and `true` on PTC roots. Never reads
 * `tools.visible` or `tools.registered`, so it is safe inside `whenSync`.
 */
export declare function isPtcScopeSync(tools: unknown, scope?: object): boolean | undefined;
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
export declare function toolDefinitions(tools: unknown, scope?: object, stepOrSet?: ToolStepOrSet): readonly ToolDefinition[];
/** The names {@link toolDefinitions} reports, in registry order. */
export declare function toolNames(tools: unknown, scope?: object, stepOrSet?: ToolStepOrSet): string[];
/** Look up one registered/visible tool definition across Native and PTC roots. */
export declare function toolLookup(tools: unknown, name: string, scope?: object): ToolDefinition | undefined;
/** Resolve the executable tool definition for `name` in `scope` and optional step/set. */
export declare function toolExecutable(tools: unknown, name: string, scope?: object, stepOrSet?: ToolStepOrSet): ToolDefinition | undefined;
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
export declare function toolCatalog(tools: unknown): readonly ToolDefinition[];
/**
 * Register a conditionally visible tool across legacy (`register(def, { when })`)
 * and 0.2.3-alpha.3 (`include({ get, getAll })` driven by `whenSync`).
 * `whenSync` must read only in-memory state and `isPtcScopeSync` — never
 * `tools.registered`, `tools.visible`, or `tools.getAll` — to avoid inclusion cycles.
 */
export declare function registerConditional(tools: unknown, def: ToolDefinition, options?: ToolConditionalOptions): () => void;
/**
 * Capture a synthetic `ToolStep`-compatible snapshot for `systemPrompt.assemble()`
 * probes on 0.2.3-alpha.3 so `PtcToolRegistry` renders `tools:ptc-only` and `tools:sdk`.
 */
export declare function buildToolStepSnapshot(tools: unknown, scope?: object): ToolStepLike | undefined;
/**
 * Read one scope's inherited name view across legacy `view()` and 0.3 `names()`.
 * `undefined` means the host publishes neither reader; it is deliberately not
 * converted into an empty set, which a restriction could mistake for "nothing
 * is restrictable".
 * @param tools - the host tools service.
 * @param scope - the viewing agent or preset.
 * @returns the restrictable (and, when available, known) names, or undefined.
 */
export declare function toolNameView(tools: unknown, scope?: object): ToolNameView | undefined;
/** Read inherited restrictable tool names across legacy `view()` and alpha.3 `names()`. */
export declare function toolRestrictableNames(tools: unknown, scope?: object): ReadonlySet<string> | undefined;
