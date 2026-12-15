/** One entry the wizard may write, already reduced to the four allowed keys. */
export type ProposedTool = {
    id: string;
    name: string;
    description: string;
    kind: 'host';
    target: string;
} | {
    id: string;
    name: string;
    description: string;
    kind: 'executor';
    executor: string;
};
/** What one answer parsed into. */
export type WizardParse = {
    ok: true;
    tools: ProposedTool[];
    discarded: {
        id: string;
        reason: string;
    }[];
} | {
    ok: false;
    reason: string;
};
/**
 * Find the first balanced JSON object in arbitrary text.
 *
 * Brace counting is string-aware: a `}` inside a quoted description must not close
 * the document early, which is exactly what a naive regex gets wrong on real answers.
 * @param text - the model's whole answer.
 * @returns the balanced object text, or undefined when there is none.
 */
export declare function firstJsonObject(text: string): string | undefined;
/**
 * Parse one model answer.
 * @param text - the model's whole answer.
 * @param executors - the executor names this package implements and may mount.
 * @returns the accepted entries plus the refusal ledger, or one reason the whole
 *   answer was unusable.
 */
export declare function parseWizardAnswer(text: string, executors: readonly string[]): WizardParse;
