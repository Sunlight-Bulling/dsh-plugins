export type PetInteraction = 'pet' | 'feed';
export interface AffinityState {
    points: number;
    lastPetAt: number;
    lastFeedAt: number;
    pets: number;
    feeds: number;
    petRejects: number;
    feedRejects: number;
    turns: number;
}
export declare const AFFINITY_MAX = 999999999;
export declare const AFFINITY_RANKS: readonly [{
    readonly min: 0;
    readonly name: "幼鲸";
    readonly emoji: "*";
}, {
    readonly min: 25;
    readonly name: "伙伴";
    readonly emoji: "**";
}, {
    readonly min: 50;
    readonly name: "挚友";
    readonly emoji: "***";
}, {
    readonly min: 80;
    readonly name: "深海羁绊";
    readonly emoji: "****";
}, {
    readonly min: 200;
    readonly name: "心有灵犀";
    readonly emoji: "*****";
}, {
    readonly min: 500;
    readonly name: "传说羁绊";
    readonly emoji: "******";
}, {
    readonly min: 2000;
    readonly name: "神话羁绊";
    readonly emoji: "*******";
}, {
    readonly min: 10000;
    readonly name: "永恒之契";
    readonly emoji: "********";
}, {
    readonly min: 100000;
    readonly name: "鲸生共渡";
    readonly emoji: "*********";
}];
export interface AffinityRankName {
    min: number;
    name: string;
    nameEn?: string;
}
export interface AffinityRank {
    min: number;
    name: string;
    nameEn?: string;
    emoji: string;
}
export declare const AFFINITY_RANKS_EN: Readonly<Record<string, string>>;
export interface AffinityConfig {
    turnReward: number;
    petReward: number;
    petCooldownMs: number;
    feedReward: number;
    feedCooldownMs: number;
}
export declare const defaultAffinityConfig: AffinityConfig;
export declare function emptyAffinity(): AffinityState;
export interface InteractionOutcome {
    affinity: AffinityState;
    delta: number;
    reaction: string;
    accepted: boolean;
}
export declare function rankOf(points: number, ladder?: readonly AffinityRankName[]): AffinityRank;
export interface PetAffinityView {
    points: number;
    rank: string;
    rankEn?: string;
    rankEmoji: string;
    pets: number;
    feeds: number;
    turns: number;
    petCooldown: boolean;
    feedCooldown: boolean;
}
export declare function affinityViewOf(state: AffinityState, nowMs: number, config?: AffinityConfig, ladder?: readonly AffinityRankName[]): PetAffinityView;
export declare function applyInteraction(state: AffinityState, kind: PetInteraction, nowMs: number, config?: AffinityConfig): InteractionOutcome;
export declare function applyTurnReward(state: AffinityState, config?: AffinityConfig): AffinityState;
//# sourceMappingURL=affinity.d.ts.map