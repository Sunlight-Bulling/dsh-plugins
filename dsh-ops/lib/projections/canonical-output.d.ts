/** One execution contract with independent Native text and typed program output. */
import type { ToolDefinition } from '../adapter/dsh/types.js';
import type { NextStepSurface } from './ptc/next-step.js';
/** Resolves the calling step's reachable surface at dispatch time. */
type SurfaceFor = (exec: Parameters<ToolDefinition['execute']>[1]) => NextStepSurface;
/** Adapt a raw kernel definition without registering it or retaining per-call state. */
export declare function canonicalOutput(tool: string, definition: ToolDefinition, surfaceFor?: SurfaceFor): ToolDefinition;
export {};
