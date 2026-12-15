import { type AffinityState } from './affinity.ts';
import { type TreatLedger } from './treats.ts';
import type { PetGameplayState } from './gameplay.ts';
export { DEFAULT_PET_ID, DEFAULT_PET_NAME } from './defaults.ts';
export interface PetDisplayConfig {
    visible: boolean;
    size: number;
    right: number;
    bottom: number;
    bubbleScale: number;
}
export declare const defaultDisplayConfig: PetDisplayConfig;
export declare const DISPLAY_SIZE_MIN = 32;
export declare const DISPLAY_SIZE_MAX = 1024;
export declare const DISPLAY_INSET_MAX = 10000;
export declare const BUBBLE_SCALE_MIN = 0.5;
export declare const BUBBLE_SCALE_MAX = 2;
export declare const BUBBLE_BASE_FONT_PX = 12;
export declare const BUBBLE_BASE_SIZE_PX = 160;
export declare const BUBBLE_FONT_MIN_PX = 10;
export declare const BUBBLE_FONT_MAX_PX = 24;
export declare function bubbleScaleFor(display: Pick<PetDisplayConfig, 'size'> & {
    bubbleScale?: number;
}): number;
export interface PetPersist {
    petId: string;
    names: Record<string, string>;
    skins: Record<string, string>;
    affinity: AffinityState;
    treats: TreatLedger;
    display: PetDisplayConfig;
    gameplay: Record<string, PetGameplayState>;
}
export declare const PET_NAME_MAX_LENGTH = 20;
export declare function emptyPersist(): PetPersist;
export declare function petHomeDir(): string;
export declare function loadPetPersist(dir?: string): PetPersist;
export declare function savePetPersist(data: PetPersist, dir?: string): void;
//# sourceMappingURL=persist.d.ts.map