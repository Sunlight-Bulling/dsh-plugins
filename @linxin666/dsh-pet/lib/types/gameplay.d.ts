export type PetRoamDirection = 'up' | 'down' | 'left' | 'right';
export declare const PET_ROAM_DIRECTIONS: readonly PetRoamDirection[];
export interface PetGameplayEffect {
    stat?: string;
    currency?: string;
    amount: number;
}
export interface PetGameplayTouchBranch {
    probability: number;
    effects?: PetGameplayEffect[];
    state?: string;
    stateMs?: number;
    phrases?: string[];
}
export interface PetGameplayTouchZone {
    name: string;
    y0: number;
    y1: number;
    branches: PetGameplayTouchBranch[];
}
export interface PetGameplayStatDef {
    max: number;
    initial?: number;
    decayPerMinute?: number;
    workingDecayPerMinute?: number;
    idleDecayPerMinute?: number;
}
export interface PetGameplayShopItem {
    id: string;
    label: string;
    image?: string;
    price: number;
    currency: string;
    effects?: PetGameplayEffect[];
    lottery?: {
        effects?: PetGameplayEffect[];
        currency?: string;
        tiers: {
            probability: number;
            prize: number;
            currency?: string;
        }[];
    };
}
export interface PetGameplayModeDef {
    state: string;
    label?: string;
    activeLabel?: string;
    restore?: {
        stat: string;
        amount: number;
        intervalMs: number;
    };
}
export interface PetGameplayManifest {
    idleDirector?: {
        intervalMs: number;
        maxMiss: number;
        idleWeight: number;
        acts: {
            track: string;
            weight: number;
            phrases?: string[];
        }[];
    };
    stats?: Record<string, PetGameplayStatDef>;
    hitBox?: {
        x0: number;
        y0: number;
        x1: number;
        y1: number;
    };
    touch?: {
        zones: PetGameplayTouchZone[];
        clickBoost?: {
            stat: string;
            min: number;
            max: number;
        };
    };
    work?: {
        state: string;
        successState: string;
        failState: string;
        tickMs: number;
        resultMs?: {
            success: number;
            fail: number;
        };
        successProbability: number;
        success?: {
            effects: PetGameplayEffect[];
        };
        fail?: {
            effects: PetGameplayEffect[];
        };
    };
    sleep?: {
        state: string;
        wakeState?: string;
        restore: {
            stat: string;
            amount: number;
            intervalMs: number;
        };
    };
    modes?: Record<string, PetGameplayModeDef>;
    roam?: {
        state: string;
        intervalMs: number;
        probability: number;
        distanceMin: number;
        distanceMax: number;
        speed: number;
        directions?: PetRoamDirection[];
    };
    passiveIncome?: {
        currency: string;
        amount: number;
        intervalMs: number;
    };
    shop?: {
        state?: string;
        items: PetGameplayShopItem[];
    };
    dragState?: string;
    dragEndState?: string;
}
export interface GameplayParseHooks {
    stateNames: ReadonlySet<string>;
    error: (message: string) => void;
}
export declare function parseGameplayManifest(raw: unknown, hooks: GameplayParseHooks): PetGameplayManifest | undefined;
export interface PetGameplayState {
    stats: Record<string, number>;
    currencies: Record<string, number>;
    mode: string | null;
    settledAt: number;
    incomeCarryMs?: number;
    restoreCarryMs?: number;
}
export declare function declaredModes(manifest: PetGameplayManifest): string[];
export declare function modeStateOf(manifest: PetGameplayManifest, mode: string): string | undefined;
export declare function modeRestoreOf(manifest: PetGameplayManifest, mode: string | null): {
    stat: string;
    amount: number;
    intervalMs: number;
} | undefined;
export declare function isDeclaredMode(manifest: PetGameplayManifest, mode: string): boolean;
export declare function initialGameplayState(manifest: PetGameplayManifest, now: number): PetGameplayState;
export declare function clampGameplay(state: PetGameplayState, manifest: PetGameplayManifest): void;
export declare function settleGameplay(state: PetGameplayState, manifest: PetGameplayManifest, now: number, options: {
    sessionActive: boolean;
}): boolean;
export declare function applyGameplayEffects(state: PetGameplayState, manifest: PetGameplayManifest, effects: readonly PetGameplayEffect[]): void;
export declare function rollTouchBranch(zone: PetGameplayTouchZone, rng: () => number): PetGameplayTouchBranch | undefined;
export declare function rollWorkOutcome(work: NonNullable<PetGameplayManifest['work']>, rng: () => number): 'success' | 'fail';
export declare function drawLotteryTier(lottery: NonNullable<PetGameplayShopItem['lottery']>, rng: () => number): {
    probability: number;
    prize: number;
    currency?: string;
};
export declare function touchZoneAt(touch: {
    zones: PetGameplayTouchZone[];
}, yFraction: number): PetGameplayTouchZone | undefined;
//# sourceMappingURL=gameplay.d.ts.map