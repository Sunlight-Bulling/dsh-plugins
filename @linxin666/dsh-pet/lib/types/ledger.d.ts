import { type AffinityConfig, type AffinityRankName, type PetAffinityView, type PetInteraction } from './affinity.ts';
import { type TreatConfig } from './treats.ts';
import { type PetRemarks } from './remarks.ts';
import type { PetDisplayConfig, PetPersist } from './persist.ts';
import type { PetGameplayState } from './gameplay.ts';
export interface LedgerConfig {
    affinity?: Partial<AffinityConfig>;
    treats?: Partial<TreatConfig>;
    remarks?: PetRemarks;
    voiceRemarks?: PetRemarks;
    rankLadder?: readonly AffinityRankName[];
}
export interface LedgerInteractionResult {
    reaction: string;
    delta: number;
    affinity: PetAffinityView;
}
export declare class PetLedger {
    private readonly affinityConfig;
    private readonly treatConfig;
    private picker;
    private rankLadder;
    private current;
    private rewardedTurns;
    private lastLegacyTurnRewardAt;
    private dirty;
    constructor(persist: PetPersist, config?: LedgerConfig);
    get affinity(): AffinityConfig;
    get snapshot(): PetPersist;
    get treatMax(): number;
    takeDirty(): boolean;
    forgetSession(sessionId: string): void;
    setDisplay(display: PetDisplayConfig): void;
    setPetId(petId: string): void;
    setGameplay(petId: string, gameplay: PetGameplayState): void;
    setPetName(petId: string, name: string): void;
    setPetSkin(petId: string, skinId: string | undefined): void;
    petSkin(petId: string): string | undefined;
    setRemarks(remarks?: PetRemarks, voiceRemarks?: PetRemarks): void;
    setRankLadder(ladder?: readonly AffinityRankName[]): void;
    settleTreats(nowMs: number): boolean;
    grantTreats(amount: number): boolean;
    spendTreats(amount: number): {
        ok: boolean;
    };
    rewardTurn(sessionId: string, turn: number, nowMs: number): boolean;
    rewardLegacyTurn(nowMs: number): boolean;
    private applyTurnReward;
    interact(kind: PetInteraction, nowMs: number): LedgerInteractionResult;
    affinityView(nowMs: number): PetAffinityView;
}
//# sourceMappingURL=ledger.d.ts.map