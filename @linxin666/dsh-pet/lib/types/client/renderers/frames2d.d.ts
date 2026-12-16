import { type PetRenderer, type PetRendererHandle } from '../../contracts/renderer.ts';
import type { ActivityPhase } from '../../state.ts';
export interface Frames2dTrackConfig {
    frames: string[];
    durations: number[];
    loop: boolean;
    fallback?: string;
}
export interface PetFrames2dConfig {
    tracks: Record<string, Frames2dTrackConfig>;
    phases: Partial<Record<ActivityPhase, string>> & {
        idle: string;
    };
    skins?: Frames2dSkinConfig[];
}
export interface Frames2dSkinConfig {
    id: string;
    label: string;
    idleTrack: string;
    clickActions?: Frames2dSkinClickActionConfig[];
    gameplayTracks?: Record<string, string>;
}
export interface Frames2dSkinClickActionConfig {
    track: string;
    probability: number;
    phrases?: string[];
}
export interface Frames2dRendererHandle extends PetRendererHandle {
    setState(track: string | undefined): void;
    setIdleTrack(track: string | undefined): void;
    currentTrack(): string;
}
export declare const frames2dRenderer: PetRenderer<PetFrames2dConfig>;
//# sourceMappingURL=frames2d.d.ts.map