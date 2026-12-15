export type ActivityPhase = 'idle' | 'waiting' | 'thinking' | 'tool' | 'review' | 'done' | 'failed';
export type PetAnimation = 'idle' | 'running-right' | 'running-left' | 'waving' | 'jumping' | 'failed' | 'waiting' | 'running' | 'review';
export interface PetStateInput {
    phase: ActivityPhase;
    line?: string;
    phrase?: string;
}
export interface PetStateSnapshot {
    animation: PetAnimation;
    bubble?: string;
    animationStartedAt: number;
    phase: ActivityPhase;
    sessionActive: boolean;
}
export interface PetStateConfig {
    celebrateMs: number;
    failureMs: number;
}
export declare const defaultPetStateConfig: PetStateConfig;
export declare function animationForPhase(phase: ActivityPhase): PetAnimation;
export declare function rowOf(animation: PetAnimation): number;
export declare class PetStateMachine {
    private readonly now;
    private phase;
    private line;
    private phrase;
    private sessionActive;
    private doneAt;
    private failedAt;
    private readonly config;
    constructor(config?: Partial<PetStateConfig>, now?: () => number);
    onActivityStatus(input: PetStateInput): void;
    onSessionActive(): void;
    onSessionDisposed(): void;
    render(): PetStateSnapshot;
}
//# sourceMappingURL=state.d.ts.map