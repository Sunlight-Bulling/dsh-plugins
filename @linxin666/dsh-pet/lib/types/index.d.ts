import { Context, type Volatile } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import { type PetConfig, type PetSettingsSection, type PetStatusBubbleMode } from './service.ts';
import { type PetDisplayConfig } from './persist.ts';
export { PetService, MAX_SESSION_BUBBLES, DEFAULT_STATUS_BUBBLE_MODE, STATUS_BUBBLE_MODES, statusBubbleMode } from './service.ts';
export type { PetConfig, PetInteractResult, PetSettingsSection, PetSessionView, PetStateView, PetStatusBubbleMode, } from './service.ts';
export { MAX_PANEL_ACTIONS, PanelActionRegistry, normalizePanelAction } from './panel-actions.ts';
export type { PetPanelActionContext, PetPanelActionHandler, PetPanelActionRegistration, PetPanelActionView, } from './panel-actions.ts';
export { AFFINITY_MAX, AFFINITY_RANKS, applyInteraction, applyTurnReward, emptyAffinity, rankOf, } from './affinity.ts';
export type { AffinityConfig, AffinityRank, AffinityRankName, AffinityState, InteractionOutcome, PetInteraction, } from './affinity.ts';
export { animationForPhase, PetStateMachine, rowOf, } from './state.ts';
export type { ActivityPhase, PetAnimation, PetStateConfig, PetStateInput, PetStateSnapshot, } from './state.ts';
export { consumeTreat, defaultTreatConfig, emptyTreatLedger, settleTreatGrants, } from './treats.ts';
export type { TreatConfig, TreatLedger, TreatSettlement } from './treats.ts';
export { BUILTIN_REMARKS, REMARK_KINDS, REMARK_LINE_MAX, REMARK_LINES_MAX, RemarkPicker, builtinRemark, normalizePetRemarks, } from './remarks.ts';
export type { PetRemarks, PetRemarksManifest, RemarkKind } from './remarks.ts';
export { DEFAULT_PET_ID, DEFAULT_PET_NAME, PET_NAME_MAX_LENGTH, defaultDisplayConfig, emptyPersist, loadPetPersist, petHomeDir, savePetPersist, } from './persist.ts';
export type { PetDisplayConfig, PetPersist } from './persist.ts';
export { DEFAULT_FRAME_COUNTS, DEFAULT_PET_CELL, DEFAULT_PET_COLUMNS, DEFAULT_PET_ROW_COUNT, DEFAULT_TRACK_PATTERNS, PET_ROW_ORDER, codexPetsDir, loadPetRegistry, petEntryView, petPackageRoot, resolvePetManifest, } from './registry.ts';
export type { PetDefinition, PetEntry, PetManifest, PetRegistry, PetRegistryOptions, PetTrackDef, PetTrackOverride, } from './registry.ts';
export { makePetRoutes, PET_API_PREFIX, PET_ASSET_PREFIX, } from './routes.ts';
export declare const name = "pet";
export declare const inject: string[];
export declare const PET_FORM_DEFAULTS: {
    readonly visible: true;
    readonly size: 160;
    readonly right: 24;
    readonly bottom: 20;
    readonly bubbleScale: 1;
    readonly petId: "whale-girl";
    readonly enabled: true;
    readonly decorationEnabled: true;
    readonly statusBubbles: PetStatusBubbleMode;
};
export type LiveField<T> = Volatile<T> | T;
export interface PetFormConfig {
    enabled?: LiveField<boolean>;
    decorationEnabled?: LiveField<boolean>;
    statusBubbles?: LiveField<PetStatusBubbleMode | undefined>;
    visible?: LiveField<boolean>;
    size?: LiveField<number>;
    right?: LiveField<number>;
    bottom?: LiveField<number>;
    bubbleScale?: LiveField<number>;
    petId?: LiveField<string | undefined>;
}
export declare const Config: z<Schemastery.ObjectS<NoInfer<{
    visible: z<boolean, boolean, "volatile-defined">;
    size: z<number, number, "volatile-defined">;
    right: z<number, number, "volatile-defined">;
    bottom: z<number, number, "volatile-defined">;
    bubbleScale: z<number, number, "volatile-defined">;
    petId: z<string, string, "volatile">;
    enabled: z<boolean, boolean, "volatile-defined">;
    decorationEnabled: z<boolean, boolean, "volatile-defined">;
    statusBubbles: z<"auto" | "off", "auto" | "off", "volatile-defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    visible: z<boolean, boolean, "volatile-defined">;
    size: z<number, number, "volatile-defined">;
    right: z<number, number, "volatile-defined">;
    bottom: z<number, number, "volatile-defined">;
    bubbleScale: z<number, number, "volatile-defined">;
    petId: z<string, string, "volatile">;
    enabled: z<boolean, boolean, "volatile-defined">;
    decorationEnabled: z<boolean, boolean, "volatile-defined">;
    statusBubbles: z<"auto" | "off", "auto" | "off", "volatile-defined">;
}>>, "plain">;
export declare function petSettingsSection(config: PetFormConfig, fallbackPetId: string, persisted?: Partial<PetDisplayConfig>, committed?: Partial<PetDisplayConfig>): PetSettingsSection;
export declare const apply: typeof applyImpl;
export type PetPluginConfig = Omit<PetConfig, 'enabled' | 'decorationEnabled'> & PetFormConfig;
declare function applyImpl(ctx: Context, config?: PetPluginConfig): void;
declare module '@deepseek-ai/cordis' {
    interface Events {
        'loader/volatile-update'(paths: readonly (readonly string[])[]): void;
    }
}
//# sourceMappingURL=index.d.ts.map