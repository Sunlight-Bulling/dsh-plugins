/**
 * Parse only the YAML subset used by the bundled preset. Unsupported
 * constructs fail closed, and relative module names resolve against the
 * preset directory so the registry mounts them from this package.
 */
import type { PresetDefinition } from '@deepseek-ai/dsh-agent-preset-registry';
export declare class CompositionError extends Error {
    constructor(message: string);
}
export interface JsExpression {
    __jsExpr: string;
}
export interface CompositionRow {
    id?: string;
    name?: string;
    group?: boolean;
    disabled?: unknown;
    isolate?: unknown;
    config?: unknown;
}
export declare function readCompositionRows(text: string, baseDir: string): PresetDefinition['plugins'];
export interface PresetMetadata {
    name?: string;
    description?: string;
    order?: number;
}
export declare function readPresetMetadata(text: string): PresetMetadata;
export declare function readPresetDefinition(id: string, dir: string): PresetDefinition;
/** Map plugin Config fields onto declared preset rows; absent values write no key. */
export interface PresetOverrides {
    presentation?: string;
    dispatcher?: boolean;
    pagedToolPatterns?: string;
    idleReclaimSteps?: number;
}
export declare function parsePagedToolPatterns(text: string | undefined): string[] | undefined;
/** Touch only existing rows; unset fields write no key so shipped values survive. */
export declare function applyPresetOverrides(rows: PresetDefinition['plugins'], overrides: PresetOverrides): PresetDefinition['plugins'];
