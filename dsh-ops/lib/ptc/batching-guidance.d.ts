import type { Agent, SandboxMode } from '../adapter/dsh/types.js';
/** Identity of the guidance in the host message source. */
export declare const BATCHING_GUIDANCE_ID = "batching-guidance";
/** Revision of the guidance text; bump it when the wording or the file format changes. */
export declare const BATCHING_GUIDANCE_REVISION = "10";
/**
 * Host source kind for guidance delivered as a user-role message.
 *
 * The message keeps `role: 'user'`, so the model still reads it as the
 * instruction that governs the task. The plugin kind is what tells the client
 * this injection is not human input: Chat files an unknown kind under its
 * producer and draws no user bubble for it.
 */
export declare const BATCHING_GUIDANCE_SOURCE_KIND = "dsh-ops:batching-guidance";
/** Identity of a short correction, kept separate from the one-time lesson. */
export declare const BATCHING_NOTICE_ID = "batching-notice";
/** Source kind reserved for short corrective notices; the full lesson uses guidance kind once. */
export declare const BATCHING_NOTICE_SOURCE_KIND = "dsh-ops:batching-notice";
declare module '@deepseek-ai/dsh-llm' {
    interface MessageSourceMap {
        'dsh-ops:batching-guidance': {
            readonly kind: 'dsh-ops:batching-guidance';
            readonly contributor: string;
            readonly revision: string;
            readonly turn: number;
            readonly step: number;
        };
        'dsh-ops:batching-notice': {
            readonly kind: 'dsh-ops:batching-notice';
            readonly contributor: string;
            readonly revision: string;
            readonly turn: number;
            readonly step: number;
        };
    }
}
/**
 * Load the batch-call guidance from an editable Markdown file.
 * The file is read once per location and cached; an unreadable or empty file
 * yields '' so delivery is skipped instead of failing a tool result.
 * @param filePath - optional override location (absolute path or file URL).
 * @returns the trimmed guidance text, or '' when it cannot be read.
 */
export declare function loadBatchingGuidance(filePath?: string | URL): string;
/**
 * What one PTC scope actually publishes, in public tool names.
 *
 * The guidance file teaches progressive disclosure, and its loader lesson assumes
 * `ops_load_sdk` is reachable. The loader is only published while dynamic loading is
 * on, so the same text must not reach a scope that has none: it would spend a round
 * trip in that scope on a call that cannot succeed.
 */
export type OutputMode = 'inspect' | 'return' | 'console' | 'neutral';
/** Selects the output API from the host's explicit PTC instructions. */
export declare function outputModeFromInstructions(instructions: string): OutputMode;
export interface GuidanceSurface {
    /** Whether the scope publishes `ops_load_sdk`. */
    readonly loader: boolean;
    /** Public names the scope publishes without loading. */
    readonly resident: readonly string[];
    /** Public names the loader can add, empty when the scope publishes no loader. */
    readonly loadable: readonly string[];
    /**
     * The session's current sandbox mode, read from the host policy.
     *
     * When present, the lesson states this mode and keeps only its own tier; when
     * absent, the shipped three-tier lesson is delivered unchanged.
     */
    readonly sandbox?: SandboxMode;
    /** Host instruction for displaying execution output. */
    readonly outputMode: OutputMode;
}
/** The heading that starts the loader lesson in the guidance file. */
export declare const LOAD_SECTION_HEADING = "## Step 3 - load before you call";
/** The heading that starts the sandbox-authority lesson in the guidance file. */
export declare const SANDBOX_SECTION_HEADING = "## Sandbox permissions";
/** The one table row that teaches the loader. */
export declare const LOAD_TABLE_ROW_PREFIX = "| ops_read_files before it is loaded";
/** The opening words of the Step 1 prose that teaches SDK loading without the tool name. */
export declare const LOAD_PROSE_ANCHOR = "SDK loading";
/**
 * Render the guidance for one published surface.
 *
 * A scope with the loader receives the shipped file unchanged unless the host
 * reports a sandbox mode, in which case only the active tier's rule is kept. A
 * loader-less scope additionally receives the same lesson with the load step
 * replaced: the prose that tells the model to load cannot be true there.
 * @param text - the loaded guidance file.
 * @param surface - what the scope publishes.
 * @returns the model-facing guidance text.
 */
export declare function renderBatchingGuidance(text: string, surface: GuidanceSurface): string;
/** A program shorter than this is treated as single-step unless it is structured. */
export declare const THIN_CODE_CHARS = 800;
/** The directive every program opens with: its declared operation list. */
export declare const PLAN_DIRECTIVE = "// plan:";
/** Features observable in the program text alone. */
export interface ProgramShape {
    /** Whether the first physical line carries a nonempty plan comment. */
    readonly hasFirstLinePlan: boolean;
    /** Operations the plan line declares; 0 when there is no plan line. */
    readonly declaredOperations: number;
    /** Static dispatch sites; a loop or map counts one, not its runtime fan-out. */
    readonly dispatchSites: number;
    readonly hasBatchingStructure: boolean;
    readonly hasBranching: boolean;
    readonly isWaiting: boolean;
    /** File work routed through the shell or raw Node IO instead of the OPS APIs. */
    readonly bypassesFileTools: boolean;
    readonly chars: number;
}
/**
 * Read the operations a program declared on its first line.
 * @param code - the `run_code` program text.
 * @returns the declared entries; empty when the first line carries no plan comment.
 */
export declare function parsePlan(code: unknown): string[];
/**
 * Read the static shape of one program.
 * @param code - the `run_code` program text, or anything that is not a string.
 * @returns the observable features; an absent program has zero of each.
 */
export declare function analyzeProgram(code: unknown): ProgramShape;
/** Which of the three tracked categories one program breaks. */
export interface ProgramViolations {
    /** The first line declares no operations. */
    readonly plan: boolean;
    /** File work bypassed the OPS APIs. */
    readonly bypass: boolean;
    /** The program spent a round trip on one operation it could have batched. */
    readonly shape: boolean;
}
/**
 * Classify one program into the three independently latched categories.
 *
 * They are kept separate on purpose: a write window or a single verdict would let
 * one category mask another, and the notice for each one names a different fix.
 * @param shape - the parsed shape of the program.
 * @returns whether each category was violated.
 */
export declare function violationsOf(shape: ProgramShape): ProgramViolations;
/** The three independently latched categories. */
export type BatchingCategory = 'plan' | 'bypass' | 'shape';
/** Delivery priority when one program breaks several categories at once. */
export declare const CATEGORY_PRIORITY: readonly BatchingCategory[];
/** One notice to deliver, attributed to the category that earned it. */
export interface ProgramNotice {
    readonly category: BatchingCategory;
    /** Host turn the notice belongs to; 0 until the host reported one. */
    readonly turn: number;
    readonly text: string;
}
/** Per-agent latch over the three categories. */
export interface ProgramLatch {
    /** Start a host turn: every category re-arms. Repeating the same turn is a no-op. */
    noteTurn(agent: Agent, turn: number): void;
    /** Record one program and return the notice it earns, if any. */
    observe(agent: Agent, code: unknown): ProgramNotice | undefined;
    /** Whether a category may still deliver in this turn. */
    isArmed(agent: Agent, category: BatchingCategory): boolean;
    /** Deliveries so far this turn, for the optional telemetry line. */
    stats(agent: Agent): {
        turn: number;
        plan: number;
        bypass: number;
        shape: number;
        total: number;
    };
    /** Drop all state for one agent. */
    forget(agent: Agent): void;
}
/**
 * The text one category delivers.
 *
 * Each notice names one fix, because the teacher trajectory already carries the full
 * procedure: repeating it here would spend the same words on every turn. The plan
 * notice says only that the comment is missing, which is all that category asks for.
 * @param category - the category that earned the notice.
 * @param surface - what the scope publishes; only the bypass notice reads it, to name APIs
 *   the scope can actually reach.
 * @returns the model-facing text, without the plugin-context envelope.
 */
export declare function noticeText(category: BatchingCategory, surface: GuidanceSurface): string;
/**
 * Create the per-agent latch used by the root `run_code` trigger.
 *
 * Compliance re-arms its own category, so a model that fixes a category and then
 * regresses earns a fresh notice instead of staying silent for the rest of the turn.
 * There is deliberately no per-turn cap: the cost of an extra short notice is bounded
 * by the notice text, while a missed correction lasts the rest of the turn.
 * @returns the latch; state is keyed by agent identity and never serialized.
 */
export declare function createProgramLatch(surfaceOf: (agent: Agent) => GuidanceSurface): ProgramLatch;
