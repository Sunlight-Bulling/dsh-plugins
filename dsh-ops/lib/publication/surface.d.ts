import { type ToolStepOrSet } from '../adapter/dsh/tools-compat.js';
/** Read one public definition list without schema cloning or per-name lookups. */
export declare const surfaceOf: (tools: unknown, scope?: object, stepOrSet?: ToolStepOrSet) => string;
/** Recover names from a registration-identity key. */
export declare const surfaceNames: (surface: string) => string[];
/** Omit toolStep/toolSet only when inspecting registrations rather than a prepared model step. */
export declare const visibleNames: (tools: unknown, scope?: object, stepOrSet?: ToolStepOrSet) => string[];
