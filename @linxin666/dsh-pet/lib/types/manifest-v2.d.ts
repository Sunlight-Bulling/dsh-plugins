import type { ActivityPhase, PetAnimation } from './state.ts';
import { type PetGameplayManifest } from './gameplay.ts';
export declare const PET_MANIFEST_V2: 2;
export declare const PET_RENDERER_KINDS: readonly ["sprite2d", "live2d", "frames2d"];
export type PetRendererKind = (typeof PET_RENDERER_KINDS)[number];
export declare const PET_ACTIVITY_PHASES: readonly ActivityPhase[];
export interface PetManifestSprite2d {
    spritesheetPath: string;
    cell?: {
        width?: number;
        height?: number;
    };
    columns?: number;
    atlasRows?: number;
    frames?: number[];
    tracks?: Record<string, unknown>;
}
export interface PetManifestLive2d {
    model: string;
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
    lipSync?: boolean;
}
export interface PetManifestFrames2dTrack {
    frames?: string[];
    frameMs?: number[];
    loop?: boolean;
    fallback?: string;
}
export interface PetManifestFrames2d {
    dir?: string;
    defaultFrameMs?: number;
    tracks: Record<string, PetManifestFrames2dTrack>;
    phases: Partial<Record<ActivityPhase, string>> & {
        idle: string;
    };
    skins?: PetManifestSkin[];
}
export interface PetManifestSkin {
    id: string;
    label: string;
    idleTrack: string;
    clickActions?: PetManifestSkinClickAction[];
    gameplayTracks?: Record<string, string>;
}
export interface PetManifestSkinClickAction {
    track: string;
    probability: number;
    phrases?: string[];
}
export interface PetManifestV2 {
    petManifestVersion: typeof PET_MANIFEST_V2;
    id: string;
    displayName: string;
    description?: string;
    version?: string;
    author?: string;
    license?: string;
    homepage?: string;
    renderer: PetRendererKind;
    sprite2d?: PetManifestSprite2d;
    live2d?: PetManifestLive2d;
    frames2d?: PetManifestFrames2d;
    gameplay?: PetGameplayManifest;
    sequences?: Partial<Record<ActivityPhase, PetAnimation[]>>;
    remarks?: unknown;
}
export interface PetManifestDiagnostic {
    level: 'error' | 'warning';
    message: string;
}
export type PetManifestParse = {
    ok: true;
    manifest: PetManifestV2;
    migrated: 'v1-compat' | undefined;
    diagnostics: PetManifestDiagnostic[];
} | {
    ok: false;
    diagnostics: PetManifestDiagnostic[];
};
export declare const KNOWN_TOP_LEVEL: Set<string>;
export declare const KNOWN_SPRITE2D: Set<string>;
export declare const KNOWN_LIVE2D: Set<string>;
export declare const KNOWN_FRAMES2D: Set<string>;
export declare const KNOWN_FRAMES2D_TRACK: Set<string>;
export declare const KNOWN_SKIN: Set<string>;
export declare const KNOWN_SKIN_CLICK: Set<string>;
export declare const FRAMES2D_MAX_SKINS = 16;
export declare const FRAMES2D_MAX_SKIN_CLICKS = 8;
export declare const FRAMES2D_MAX_SKIN_GAMEPLAY = 8;
export declare function safeManifestPath(raw: unknown): string | undefined;
export declare function parsePetManifest(raw: unknown, sourceLabel: string): PetManifestParse;
//# sourceMappingURL=manifest-v2.d.ts.map