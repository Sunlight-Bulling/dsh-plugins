import type { ActivityPhase } from '../state.ts';
export interface PhaseStream {
    get(): ActivityPhase;
    subscribe(listener: (phase: ActivityPhase) => void): () => void;
    push(phase: ActivityPhase): void;
}
export declare function createPhaseStream(initial?: ActivityPhase): PhaseStream;
//# sourceMappingURL=phase-stream.d.ts.map