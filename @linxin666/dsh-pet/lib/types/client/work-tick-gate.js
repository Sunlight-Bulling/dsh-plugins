export const DEFAULT_WORK_TICK_MS = 10_000;
const MIN_WORK_TICK_MS = 1_000;
const MAX_WORK_TICK_MS = 60_000;
export function workTickWindowMs(tickMs) {
    if (typeof tickMs !== 'number' || !Number.isFinite(tickMs))
        return DEFAULT_WORK_TICK_MS;
    return Math.min(MAX_WORK_TICK_MS, Math.max(MIN_WORK_TICK_MS, tickMs));
}
export function createWorkTickGate(now = Date.now) {
    let lastAdjudicatedAt = 0;
    return {
        allow: (tickMs) => {
            const at = now();
            if (at - lastAdjudicatedAt < workTickWindowMs(tickMs))
                return false;
            lastAdjudicatedAt = at;
            return true;
        },
        reset: () => {
            lastAdjudicatedAt = 0;
        },
    };
}
