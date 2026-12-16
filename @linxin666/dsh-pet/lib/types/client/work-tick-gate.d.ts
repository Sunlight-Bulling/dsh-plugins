export declare const DEFAULT_WORK_TICK_MS = 10000;
export declare function workTickWindowMs(tickMs: number | undefined): number;
export interface WorkTickGate {
    allow: (tickMs: number | undefined) => boolean;
    reset: () => void;
}
export declare function createWorkTickGate(now?: () => number): WorkTickGate;
//# sourceMappingURL=work-tick-gate.d.ts.map