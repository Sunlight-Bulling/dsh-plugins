import type { PetTrackDef } from '../registry.ts';
import type { PetAnimation } from '../state.ts';
export interface SequenceFrame {
    animation: PetAnimation;
    frameIndex: number;
}
export interface SequenceTimeline {
    frameAt(elapsedMs: number): SequenceFrame;
    remainingAt(elapsedMs: number): number;
}
export declare function createSequenceTimeline(sequence: readonly PetAnimation[], tracks: Record<PetAnimation, PetTrackDef>): SequenceTimeline;
export declare function sequenceFrameAt(sequence: readonly PetAnimation[], tracks: Record<PetAnimation, PetTrackDef>, elapsedMs: number): SequenceFrame;
//# sourceMappingURL=sequences.d.ts.map