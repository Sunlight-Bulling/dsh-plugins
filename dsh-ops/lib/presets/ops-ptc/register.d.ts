import type { Context } from '../../adapter/dsh/types.js';
/** The host plugin that declares one preset row. */
export declare const PRESET_PLUGIN = "@deepseek-ai/dsh-agent-preset";
/** The preset id the host preset registry publishes under. */
export declare const PRESET_ID = "ops-ptc";
/**
 * Keep the host capabilities the JSON directory cannot replace: agent identity,
 * instructions, time context, the PTC tool row, and the delegation group. That
 * host group provides subagent, subagent_fork, and subagent-control. Its workflow
 * plugins are already disabled upstream.
 *
 * The PTC row is named by the shipped fragment's dialect (`tool-registry-ptc`);
 * `adaptPresetForHost` renames it to `tool-executor-ptc` before this projection on
 * a 0.2.2 / 0.2.3-alpha.2 host, so `PTC_TOOL_ROWS` accepts either id.
 *
 * Continue dropping the rows the JSON directory replaces: tool-bash, tool-fs,
 * tool-fs-search, tool-jobs, tool-schedule, skill-filesystem, tool-skill,
 * command-goal, tool-goal, planning, compaction, tool-ask-user, tool-todo,
 * tool-web, present, tool-document, tool-plugin-manager, and
 * tool-plugin-market.
 * Review this allowlist when the host adds or renames a tool group, since the
 * filter silently drops unlisted groups (#1139).
 */
export declare const COMPACT_PLUGIN_KEEP: readonly string[];
/** The profile entry whose volatile `selectedDefault` names the default preset. */
export declare const REGISTRY_NAMESPACE = "agent-preset-registry";
/**
 * The shipped preset fragment, resolved from the compiled module (so
 * `lib/presets/ops-ptc/register.js` finds `<package>/presets/ops-ptc.patch.yml`).
 */
export declare const FRAGMENT_FILE: string;
/** One child plugin row of a preset declaration, in the loader's own dialect. */
export interface PresetPlugin {
    readonly id?: string;
    readonly name: string;
    readonly group?: boolean;
    readonly disabled?: unknown;
    readonly config?: unknown;
}
/** Identity, display fields and child plugins the registry accepts for one preset. */
export interface PresetDefinition {
    readonly id: string;
    readonly name?: string;
    readonly description?: string;
    readonly order?: number;
    readonly plugins: readonly PresetPlugin[];
}
/** The registry's `selectedDefault` reference: a read-only volatile snapshot. */
export interface DefaultSelection {
    get(): string | undefined;
}
/** The registry fields the default-preset switch reads. */
export interface PresetRegistryConfig {
    readonly default: string;
    readonly selectedDefault?: DefaultSelection;
}
/** The slice of the host `agentPresets` service this registration needs. */
export interface PresetRegistry {
    readonly config: PresetRegistryConfig;
    readonly defaultId: string;
    register(definition: PresetDefinition): Promise<() => Promise<void>>;
}
/** The slice of the host settings service used to persist the selected default. */
export interface SettingsService {
    update(namespace: string, patch: Record<string, unknown>): Promise<unknown>;
}
/** One parsed loader patch list, as the host's `loadOverlayPatches` returns it. */
export type FragmentLoader = (binName: string, file: string) => readonly unknown[];
/** Test seams; production calls pass nothing. */
export interface RegistrationOptions {
    /** Replace the host fragment parser (tests only). */
    load?: FragmentLoader;
    /** Replace the warning sink (tests only); defaults to the row logger. */
    warn?: (message: string) => void;
    /** Replace the fragment path (tests only); defaults to {@link FRAGMENT_FILE}. */
    file?: string;
    /** Replace the host entry anchor (tests only); defaults to `process.argv[1]`. */
    hostEntry?: string;
}
/** The subset of the host boot package this registration needs. */
export interface AppBootApi {
    loadOverlayPatches?: FragmentLoader;
}
/** One loaded host boot copy: the module file and the parser this module needs. */
export interface ResolvedAppBoot {
    readonly file: string;
    readonly load: FragmentLoader;
}
/**
 * The operator action behind the page's button.
 *
 * Nothing writes the profile's default preset on its own: not an apply, not a
 * remount, not an unload. This action is the only path, so a default the operator
 * chose anywhere else is never overridden behind their back.
 */
export interface PresetDefaultAction {
    status: 'applied' | 'no-update' | 'unavailable' | 'failed';
    message: string;
    /** The default preset after the call, when the host can report it. */
    defaultPreset?: string;
}
/** What {@link registerOpsPtcPreset} hands back: the one action an operator can run. */
export interface OpsPtcPreset {
    applyDefault(): Promise<PresetDefaultAction>;
}
/**
 * Every require anchor this process may resolve the host boot package from.
 *
 * The order is deliberate: this package's own tree first (a hoisted profile
 * copy), then the running host entry's real path, then whatever the profile
 * layer installed. Only the first and last can resolve a non-host copy; the
 * host entry is the authoritative one.
 * @param hostEntryPath - entry to anchor on; defaults to {@link hostEntry}.
 * @returns absolute anchor paths, in priority order.
 */
export declare function appBootAnchors(hostEntryPath?: string): string[];
/**
 * Resolve and load the host boot package that owns `loadOverlayPatches`.
 *
 * A bare import from this installed package misses the host copy in a profile
 * layout that does not hoist it. The host entry is reached through its real path
 * because the published bin is a symlink. A copy that resolves but does not load
 * (or lacks the parser) is skipped instead of failing the registration.
 * @param hostEntryPath - entry to anchor on; tests inject one; defaults to argv.
 * @returns the resolved module file and its loader, or undefined when no copy loads.
 */
export declare function resolveAppBoot(hostEntryPath?: string): Promise<ResolvedAppBoot | undefined>;
/**
 * Find the ops-ptc declaration in one parsed patch list.
 * @param patches - the parsed loader patch entries.
 * @returns the preset definition, or undefined when no row declares the preset.
 * @throws when the row declares the preset but carries no child plugin list.
 */
export declare function definitionFromPatches(patches: readonly unknown[]): PresetDefinition | undefined;
/**
 * Parse the fragment and read the ops-ptc definition.
 *
 * Every failure is a warning: a missing, unreadable or malformed fragment only
 * costs this preset, it must never take the plugin row (and its tools) down.
 * @param options - test seams; production passes none.
 * @param root - the row context that owns the warning sink.
 * @returns the definition, or undefined when the preset cannot be registered.
 */
export declare function readOpsPtcDefinition(options: RegistrationOptions, root: Context): Promise<PresetDefinition | undefined>;
/**
 * Register the ops-ptc preset once the host registry is available.
 *
 * The call is synchronous by design: the registration itself is asynchronous,
 * and a delay or failure must never delay the row's tools. Disposal releases the
 * registration through the same injected context that created it; a remount
 * injects a new context and registers again.
 * @param root - this plugin row's context.
 * @param options - test seams; production passes none.
 * @returns the registration's one operator action; the work itself continues in the background.
 */
export declare function registerOpsPtcPreset(root: Context, options?: RegistrationOptions): OpsPtcPreset;
/**
 * Adapt the registry-based `ops-ptc` preset plugin list when mounted on a legacy DSH
 * `0.2.2` / `0.2.3-alpha.2` host where `dsh-tool-registry-ptc` and
 * `dsh-tool-document` are absent and `dsh-tool-executor-ptc` owns PTC.
 * @param definition - parsed preset definition from `presets/ops-ptc.patch.yml`.
 * @param hostEntryPath - optional host entry override (tests only).
 * @param anchorsOverride - explicit resolution anchors (tests only).
 * @returns the original or legacy-adapted preset definition.
 */
export declare function adaptPresetForHost(definition: PresetDefinition, hostEntryPath?: string, anchorsOverride?: readonly string[]): PresetDefinition;
/**
 * Project a host preset definition onto the compact ops-ptc surface: agent
 * identity, instructions, time context and the PTC tool row, whichever id the
 * host dialect uses. The JSON directory is the whole tool surface, so every
 * other row is dropped (#1106).
 * @param definition - a parsed fragment already adapted to the host dialect.
 * @returns the plugins the host registry should see.
 * @throws {Error} names the missing row when neither PTC dialect is present, so
 * a broken fragment fails here instead of inside the loader's AggregateError.
 */
export declare function compactPresetPlugins(definition: PresetDefinition): PresetPlugin[];
