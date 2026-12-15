export interface TreatConfig {
    turnsPerTreat: number;
    timeTreatMs: number;
    maxTreats: number;
}
export declare const defaultTreatConfig: TreatConfig;
export interface TreatLedger {
    treats: number;
    lastTreatGrantAt: number;
    turnsAtLastTreatGrant: number;
}
export declare function emptyTreatLedger(): TreatLedger;
export interface TreatSettlement {
    ledger: TreatLedger;
    gained: number;
}
export declare function settleTreatGrants(ledger: TreatLedger, turns: number, nowMs: number, config?: TreatConfig): TreatSettlement;
export declare function consumeTreat(ledger: TreatLedger): {
    ok: true;
    ledger: TreatLedger;
} | {
    ok: false;
};
//# sourceMappingURL=treats.d.ts.map