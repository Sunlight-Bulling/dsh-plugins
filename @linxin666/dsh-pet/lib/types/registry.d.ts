import type { ActivityPhase, PetAnimation } from './state.ts';
import { type PetRemarks, type PetRemarksManifest } from './remarks.ts';
import { type PetPanelView, type VoicePack } from './voice-pack.ts';
import { type DecorationView } from './contracts/status-decoration.ts';
import { type PetRendererKind } from './manifest-v2.ts';
import type { PetGameplayManifest } from './gameplay.ts';
export declare const PET_ROW_ORDER: readonly PetAnimation[];
export interface PetCell {
    width: number;
    height: number;
}
export declare const DEFAULT_PET_CELL: PetCell;
export declare const DEFAULT_PET_COLUMNS = 8;
export declare const DEFAULT_PET_ROW_COUNT = 9;
export declare const DEFAULT_FRAME_COUNTS: readonly number[];
export declare function petPackageRoot(importMetaUrl: string): string;
export declare function codexPetsDir(env?: NodeJS.ProcessEnv, home?: string): string;
export interface PetTrackDef {
    frames: number[];
    durations: number[];
    loop: boolean;
    fallback?: PetAnimation;
}
export declare const DEFAULT_TRACK_PATTERNS: Record<PetAnimation, {
    durations: number[];
    loop: boolean;
    fallback?: PetAnimation;
}>;
export interface PetManifest {
    id: string;
    displayName: string;
    description?: string;
    spritesheetPath: string;
    cell?: {
        width?: number;
        height?: number;
    };
    columns?: number;
    frames?: number[];
    tracks?: Partial<Record<PetAnimation, PetTrackOverride>>;
    sequences?: Partial<Record<ActivityPhase, PetAnimation[]>>;
    remarks?: PetRemarksManifest;
}
export interface PetTrackOverride {
    durations?: number[];
    loop?: boolean;
    fallback?: PetAnimation;
}
export interface PetLive2dDefinition {
    modelUrl: string;
    modelPath: string;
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
export interface PetFrames2dTrackView {
    frames: string[];
    durations: number[];
    loop: boolean;
    fallback?: string;
}
export interface PetFrames2dDefinition {
    tracks: Record<string, PetFrames2dTrackView>;
    phases: Partial<Record<ActivityPhase, string>> & {
        idle: string;
    };
    skins?: PetSkinDefinition[];
}
export interface PetSkinDefinition {
    id: string;
    label: string;
    idleTrack: string;
    clickActions?: PetSkinClickActionDefinition[];
    gameplayTracks?: Record<string, string>;
}
export interface PetSkinClickActionDefinition {
    track: string;
    probability: number;
    phrases?: string[];
}
export interface PetDefinition {
    id: string;
    displayName: string;
    description: string;
    renderer: PetRendererKind;
    live2d?: PetLive2dDefinition;
    frames2d?: PetFrames2dDefinition;
    gameplay?: PetGameplayManifest;
    cell: PetCell;
    columns: number;
    rows: number[];
    atlasRows: number;
    tracks: Record<PetAnimation, PetTrackDef>;
    sequences?: Partial<Record<ActivityPhase, PetAnimation[]>>;
    atlasUrl: string;
    manifestUrl: string;
    panel?: PetPanelView;
}
export interface PetEntry extends PetDefinition {
    dir: string;
    spritesheetPath: string;
    servable: readonly string[];
    remarks?: PetRemarks;
    voice?: VoicePack;
}
export interface PetRegistry {
    entries: PetEntry[];
    warnings: string[];
    diagnostics: PetRegistryDiagnostic[];
    byId(id: string): PetEntry | undefined;
    defaultEntry(): PetEntry;
    globalVoice?: VoicePack;
    decorations?: DecorationEntry[];
    decorationById?(id: string): DecorationEntry | undefined;
}
export interface DecorationEntry extends DecorationView {
    dir: string;
    entryPath: string;
    servable: readonly string[];
    license: string;
}
export interface PetRegistryDiagnostic {
    level: 'error' | 'warning';
    source: string;
    message: string;
}
export interface PetRegistryOptions {
    packageRoot: string;
    assetPrefix?: string;
    petsDir?: string;
    dshPetsDir?: string;
    extra?: readonly PetManifest[];
}
export declare function resolvePetManifest(raw: unknown, dir: string, options?: {
    assetPrefix?: string;
    warnings?: string[];
}): PetEntry | undefined;
export declare const PET_SCAN_JSON_CAP: number;
export declare const PET_SCAN_LIVE2D_MODEL_CAP: number;
export declare const DECORATION_ASSET_PREFIX = "/api/pet/decoration";
export declare function loadPetRegistry(options: PetRegistryOptions): PetRegistry;
export declare const DEFAULT_DECORATION_ID = "whale";
export declare function decorationView(entry: DecorationEntry): DecorationView;
export declare function petEntryView(entry: PetEntry, globalVoice?: VoicePack): PetDefinition;
export declare function petAtlasFile(entry: PetEntry): string;
//# sourceMappingURL=registry.d.ts.map