export const defaultTreatConfig = {
    turnsPerTreat: 30,
    timeTreatMs: 300 * 60_000,
    maxTreats: 20,
};
export function emptyTreatLedger() {
    return { treats: 0, lastTreatGrantAt: 0, turnsAtLastTreatGrant: 0 };
}
function cap(treats, max) {
    return Math.min(max, Math.max(0, treats));
}
export function settleTreatGrants(ledger, turns, nowMs, config = defaultTreatConfig) {
    const turnDelta = Math.max(0, turns - ledger.turnsAtLastTreatGrant);
    const workGrants = Math.floor(turnDelta / config.turnsPerTreat);
    const timeAnchor = ledger.lastTreatGrantAt === 0 ? nowMs : ledger.lastTreatGrantAt;
    const timeGrants = Math.floor(Math.max(0, nowMs - timeAnchor) / config.timeTreatMs);
    const gained = workGrants + timeGrants;
    if (gained <= 0) {
        if (ledger.lastTreatGrantAt === 0) {
            return { ledger: { ...ledger, lastTreatGrantAt: nowMs }, gained: 0 };
        }
        return { ledger, gained: 0 };
    }
    return {
        ledger: {
            treats: cap(ledger.treats + gained, config.maxTreats),
            lastTreatGrantAt: timeGrants > 0
                ? timeAnchor + timeGrants * config.timeTreatMs
                : timeAnchor,
            turnsAtLastTreatGrant: workGrants > 0
                ? turns - (turnDelta % config.turnsPerTreat)
                : ledger.turnsAtLastTreatGrant,
        },
        gained,
    };
}
export function consumeTreat(ledger) {
    if (ledger.treats <= 0)
        return { ok: false };
    return { ok: true, ledger: { ...ledger, treats: ledger.treats - 1 } };
}
