/**
 * The single row's page, exactly as the maintainer specified it.
 *
 * Bundle switches, four switches per preset, and one card for the three
 * opt-in features. Every switch is addressed by a path (`[section, key]`) so the
 * three opt-in switches can share one card while still writing their own section.
 */
import type { SettingsPathOpView } from '../adapter/dsh/types.js';
import type { Translator } from './locales.js';
/** A key of the OPS locale namespace. */
export type LocaleKey = Parameters<Translator>[0];
/** One editable switch. */
export interface FieldSpec {
    readonly path: readonly string[];
    readonly label: LocaleKey;
    readonly hint?: LocaleKey;
    /** Bundle switch that must be on for this field to apply. */
    readonly gatedBy?: BundleGate;
    readonly disabled?: boolean;
}
/** One bundle switch name, for the page's gating hints. */
export type BundleGate = 'bash' | 'hidePwsh' | 'hideOfficialTools' | 'dynamicTools';
/** One page group. */
export interface GroupSpec {
    readonly id: string;
    readonly label: LocaleKey;
    readonly hint?: LocaleKey;
    /** Groups with a toggle carry their own enable switch as `[id, enabled]`. */
    readonly toggle: boolean;
    readonly labelText?: string;
    readonly togglePath?: readonly string[];
    readonly fields: readonly FieldSpec[];
}
/** The row id the single bundle row declares. */
export declare const ROW_ID = "dsh-ops";
/** Draft values, keyed by `section.key`. */
export type RowDraft = Record<string, boolean>;
/** The bundle switches: the four gates; the default preset has its own action. */
export declare const GLOBAL: readonly FieldSpec[];
/** Every group, in page order. */
export declare const GROUPS: readonly GroupSpec[];
/** The draft key of one switch. */
export declare const flatKey: (path: readonly string[]) => string;
/** What the saved config leaves open, decided by the host rather than by a stored boolean. */
export interface ReadOptions {
    /** Whether the companion plugin is installed; it decides an unsaved link. */
    readonly pwsh7Installed?: boolean;
}
/**
 * Read the page values out of the raw saved config.
 * @param raw - the host-provided saved values.
 * @param options - detection inputs the saved values do not carry.
 * @returns one value per switch.
 */
export declare function groupsFor(raw: Record<string, unknown>): readonly GroupSpec[];
export declare function readRowValues(raw: Record<string, unknown>, options?: ReadOptions): RowDraft;
/**
 * The bundle switches as the draft holds them.
 * @param draft - the current page values.
 * @returns the gate each preset's gated switches are checked against.
 */
export declare function bundleGates(draft: RowDraft): Record<BundleGate, boolean>;
/**
 * The nested write operations that turn the saved values into the draft.
 *
 * The baseline is read with the same detection the draft used. Without that, an
 * unsaved link on an installed companion reads as `false` in the baseline and any
 * save — even of an unrelated switch — writes it as an explicit `true`, freezing
 * a value the operator never touched. With it, an untouched link produces no
 * operation and keeps following detection, while a switch the operator flipped
 * differs from the same baseline and is always written.
 *
 * @param draft - the current page values.
 * @param raw - the saved values the draft was read from.
 * @param options - detection inputs used to read `raw`, as the draft was.
 * @returns path operations for `form.mutate`.
 */
export declare function changedFields(draft: RowDraft, raw: Record<string, unknown>, options?: ReadOptions): SettingsPathOpView[];
/** The Bash executor a row page offers: the packaged Niubash rung, an explicit path, or a disagreement. */
export type ExecutorEngine = 'niubash' | 'git' | 'mixed';
/** The executor choice as the page holds it, before it is written. */
export interface ExecutorChoice {
    readonly engine: ExecutorEngine;
    /** The explicit executable; empty unless `engine` is `git`. */
    readonly path: string;
}
/** The mode sections that publish ops_bash and therefore own `bashPath`. */
export declare const EXECUTOR_SECTIONS: readonly ["minimal", "standard", "ptc", "cordis"];
/** The mode sections controlled by the existing PTC disclosure card. */
export declare const DISCLOSURE_SECTIONS: readonly ["ptc"];
/** The disclosure tier the page holds; every PTC row shares one saved choice. */
export type DisclosureSelection = 'on-demand' | 'full';
/**
 * Read the disclosure tier the saved rows stand for.
 *
 * `DISCLOSURE_SECTIONS` holds exactly one row, so saved state always agrees with
 * itself and there is no "the rows disagree" value to render. If a second PTC row
 * is ever added, reintroduce that value here and in the row form together.
 * @param raw - the saved row config.
 * @returns the tier the PTC rows stand for.
 */
export declare function readDisclosure(raw: Record<string, unknown>): DisclosureSelection;
/**
 * Whether the page's tier still differs from what is saved.
 * @param selection - the operator's current choice.
 * @param raw - the saved row config.
 * @returns true when saving must write the tier.
 */
export declare function disclosureDiffers(selection: DisclosureSelection, raw: Record<string, unknown>): boolean;
/**
 * The write operations that turn the saved rows into the reviewed tier.
 *
 * \`full\` pins every PTC row; \`on-demand\` returns every row that carries the key
 * to the absent default, so an old profile saved through the card is
 * letter-identical to one that never met it.
 * @param raw - the saved row config.
 * @param tier - the operator's choice.
 * @returns \`set\` operations for \`full\`, \`unset\` for the default rung.
 */
export declare function disclosureOps(raw: Record<string, unknown>, tier: DisclosureSelection): SettingsPathOpView[];
/**
 * Read the executor the saved row stands for.
 * @param raw - the saved row config.
 * @returns the packaged default, one explicit path, or `mixed` when the modes disagree.
 */
export declare function readExecutor(raw: Record<string, unknown>): ExecutorChoice;
/**
 * Whether the page's choice still differs from what is saved.
 * @param choice - the operator's current choice.
 * @param raw - the saved row config.
 * @returns true when saving must write something.
 */
export declare function executorDiffers(choice: ExecutorChoice, raw: Record<string, unknown>): boolean;
/**
 * The write operations that turn the saved row into the reviewed selection.
 * @param raw - the saved row config.
 * @param selection - the host's verified answer for the choice.
 * @returns `unset` for the default rung, `set` for an explicit executable.
 */
export declare function executorOps(raw: Record<string, unknown>, selection: {
    clear: boolean;
    file?: string;
}): SettingsPathOpView[];
