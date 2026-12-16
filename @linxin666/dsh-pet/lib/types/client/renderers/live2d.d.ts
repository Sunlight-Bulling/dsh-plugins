import type { ActivityPhase } from '../../state.ts';
import { type PetRenderer, type PetRendererHandle } from '../../contracts/renderer.ts';
export interface PetLive2dConfig {
    modelUrl: string;
    scale?: number;
    translate?: {
        x?: number;
        y?: number;
    };
    motions: Partial<Record<ActivityPhase, string>> & {
        idle: string;
    };
    expressions?: Partial<Record<ActivityPhase, string>>;
    hitAreas?: string[];
}
export type Live2dErrorCode = 'core-missing' | 'vendor-missing' | 'load-failed';
export interface Live2dRendererHandle extends PetRendererHandle {
    tap(x: number, y: number): void;
    onError(listener: (code: Live2dErrorCode) => void): void;
}
export declare function resetLive2dRenderer(): void;
export declare const live2dRenderer: PetRenderer<PetLive2dConfig>;
//# sourceMappingURL=live2d.d.ts.map