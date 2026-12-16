import { type VoicePackOverrides, type WhisperCategory, type WhisperResult } from './chatter.ts';
import { type PetRemarks } from './remarks.ts';
import type { AffinityRankName } from './affinity.ts';
export declare const VOICE_PACK_V1: 1;
export declare const PANEL_ACTIONS: readonly ["feed", "rename", "hide"];
export type PanelAction = (typeof PANEL_ACTIONS)[number];
export declare const PANEL_LABEL_KEYS: readonly ["feed", "rename", "hide", "confirm"];
export type PanelLabelKey = (typeof PANEL_LABEL_KEYS)[number];
export declare const PANEL_STAT_KEYS: readonly ["rank", "treats", "points"];
export type PanelStatKey = (typeof PANEL_STAT_KEYS)[number];
export interface PetPanelView {
    labels?: Partial<Record<PanelLabelKey, string>>;
    stats?: Partial<Record<PanelStatKey, string>>;
    actions?: PanelAction[];
    ranks?: readonly AffinityRankName[];
}
export interface VoicePack {
    overrides: VoicePackOverrides;
    panel?: PetPanelView;
    remarks?: PetRemarks;
    ranks?: Record<string, string>;
}
export declare const VOICE_POOL_LINES_MAX = 64;
export declare const VOICE_LINE_MAX = 160;
export declare const VOICE_LABEL_MAX = 40;
export declare const VOICE_STAT_MAX = 80;
export declare const RANK_LADDER_MAX = 16;
export declare const RANK_NAME_MAX = 24;
type PoolKind = 'status' | 'tools' | 'toolRemaining' | 'whisperCategory' | 'whisperResult' | 'label' | 'stat';
export declare function normalizePool(raw: unknown, kind: PoolKind, onWarning?: (message: string) => void): string[] | undefined;
export declare function normalizeWhisperCategories(raw: unknown, onWarning?: (message: string) => void): Partial<Record<WhisperCategory, readonly string[]>> | undefined;
export declare function normalizeWhisperResults(raw: unknown, onWarning?: (message: string) => void): Partial<Record<WhisperResult, readonly string[]>> | undefined;
export declare function normalizeRankLadder(raw: unknown, onWarning?: (message: string) => void): AffinityRankName[] | undefined;
export declare function normalizePanel(raw: unknown, onWarning?: (message: string) => void): PetPanelView | undefined;
export declare const VOICE_PACK_KEYS: Set<string>;
export declare const WHISPER_KEYS: Set<string>;
export declare function normalizeVoicePack(raw: unknown, onWarning?: (message: string) => void): VoicePack | undefined;
export declare function mergeVoicePacks(...layers: (VoicePack | undefined)[]): VoicePack | undefined;
export {};
//# sourceMappingURL=voice-pack.d.ts.map