export declare const LIANGSHEN_PRESET_ID = "liangshen";
export type LeverState = 'on' | 'off' | 'locked' | 'missing';
export interface LeverFacts {
    blank: boolean;
    agentPreset?: string;
    available: readonly string[];
    fallback?: string;
    previous?: string;
}
export declare function leverState(facts: LeverFacts): LeverState;
/**
 * Skip LiangShen and stale roster ids when choosing a restore target; the
 * fallback keeps push-up usable when the deployment default is LiangShen.
 */
export declare function restoreTarget(facts: LeverFacts): string | undefined;
export declare function isActionable(state: LeverState): boolean;
