import type { Context } from './types.js';
export declare function declaredHostRange(): string | undefined;
/** Compatibility helper for callers asking only for the first lower bound. */
export declare function declaredHostFloor(): string | undefined;
/** A precedence comparison alone cannot establish host compatibility. */
export declare function versionBelowFloor(actual: string, floor: string): boolean;
/** Match DSH preflight, but never refuse a host whose version cannot be established. */
export declare function assertHostFloor(ctx: Context): Promise<void>;
