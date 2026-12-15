import { type PetAnimation } from '../state.ts';
import type { PetCell, PetTrackDef } from '../registry.ts';
export type TrackDef = PetTrackDef;
export declare function rowOfTrack(animation: PetAnimation): number;
export declare function scaledCellSize(cell: PetCell, scale: number): {
    width: number;
    height: number;
};
export declare function framePosition(cell: PetCell, row: number, col: number, scale?: number): {
    x: number;
    y: number;
};
export declare function trimTrack(track: TrackDef, frameCount: number): TrackDef;
//# sourceMappingURL=spritesheet.d.ts.map