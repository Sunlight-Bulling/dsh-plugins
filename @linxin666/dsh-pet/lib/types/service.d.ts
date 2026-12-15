import { Context, Service } from '@deepseek-ai/cordis';
import type { AffinityConfig, PetAffinityView, PetInteraction } from './affinity.ts';
import { type PetAnnouncement } from './announce.ts';
import type { TreatConfig } from './treats.ts';
import { type LedgerInteractionResult } from './ledger.ts';
import { type PetPanelActionRegistration, type PetPanelActionView } from './panel-actions.ts';
import { type PetDisplayConfig } from './persist.ts';
import { type PetDefinition, type PetManifest, type PetRegistry, type PetRegistryDiagnostic } from './registry.ts';
import type { DecorationView } from './contracts/status-decoration.ts';
import { type PetStateConfig, type PetStateSnapshot } from './state.ts';
export interface PetConfig {
    affinity?: Partial<AffinityConfig>;
    state?: Partial<PetStateConfig>;
    treats?: Partial<TreatConfig>;
    persistDir?: string;
    enabled?: boolean;
    decorationEnabled?: boolean;
    statusBubbles?: PetStatusBubbleMode;
    registry?: PetRegistry;
    pets?: readonly PetManifest[];
}
export interface PetSettingsSection {
    petId?: string;
    visible: boolean;
    size: number;
    right: number;
    bottom: number;
    bubbleScale?: number;
    enabled?: boolean;
    decorationEnabled?: boolean;
    statusBubbles?: PetStatusBubbleMode;
}
export type PetStatusBubbleMode = 'auto' | 'off';
export declare const STATUS_BUBBLE_MODES: readonly PetStatusBubbleMode[];
export declare const DEFAULT_STATUS_BUBBLE_MODE: PetStatusBubbleMode;
export declare function statusBubbleMode(value: unknown): PetStatusBubbleMode;
export declare const PET_SETTINGS_NAMESPACE = "pet";
export interface PetSessionView {
    sessionId: string;
    animation: PetStateSnapshot['animation'];
    bubble: string;
    phase: PetStateSnapshot['phase'];
    whisper?: string;
}
export declare const MAX_SESSION_BUBBLES = 12;
export interface PetStateView {
    animation: PetStateSnapshot['animation'];
    bubble?: string;
    phase: PetStateSnapshot['phase'];
    sessionActive: boolean;
    sessions?: PetSessionView[];
    affinity: PetAffinityView;
    display: PetDisplayConfig;
    pet: {
        id: string;
        displayName: string;
        description: string;
    };
    name: string;
    skin?: string;
    treats: {
        stocked: number;
        max: number;
    };
    decoration?: DecorationView;
    gameplay?: PetGameplayStateView;
    announcement?: PetAnnouncement;
    announcements?: PetAnnouncement[];
    statusBubbles?: PetStatusBubbleMode;
    panelActions?: PetPanelActionView[];
}
export type PetInteractResult = LedgerInteractionResult;
export interface PetGameplayStateView {
    stats: Record<string, number>;
    mode: string | null;
}
export interface PetGameplayVerbResult {
    ok: boolean;
    error?: string;
    hit?: boolean;
    state?: string;
    stateMs?: number;
    phrase?: string;
    outcome?: 'success' | 'fail';
    prize?: {
        amount: number;
        currency: string;
    };
    view?: PetGameplayStateView;
}
declare module '@deepseek-ai/cordis' {
    interface Context {
        pet: PetService;
    }
}
export declare class PetService extends Service {
    static inject: string[];
    private readonly machine;
    private readonly stateConfig;
    private readonly ledger;
    private readonly registry;
    private readonly persistDir;
    private enabled;
    private decorationEnabled;
    private statusBubbles;
    private readonly announcements;
    private disposeActivity;
    private displaySession;
    private voiceCache;
    private readonly sessionActivity;
    private readonly panelActions;
    private readonly officialEventSessions;
    settingsNamespaceProvider: (() => string | undefined) | undefined;
    constructor(ctx: Context, config?: PetConfig);
    private voicePools;
    isEnabled(): boolean;
    private voiceLayers;
    private applyVoiceLayers;
    state(currentSessionId?: string): Promise<PetStateView>;
    announce(input: unknown): {
        ok: boolean;
    };
    private freshAnnouncements;
    registerPanelAction(action: PetPanelActionRegistration): () => void;
    selectPanelAction(id: string): Promise<{
        ok: boolean;
        error?: string;
    }>;
    display(): PetDisplayConfig;
    pets(): Promise<PetDefinition[]>;
    registrySnapshot(): PetRegistry;
    diagnostics(): Promise<{
        diagnostics: PetRegistryDiagnostic[];
    }>;
    private activeDecoration;
    activeEntry(): NonNullable<PetRegistry['entries'][number]>;
    selectedPetId(): string;
    petName(petId?: string): string;
    setPetId(petId: string): Promise<{
        ok: true;
        petId: string;
    } | {
        ok: false;
        error: string;
    }>;
    setEnabled(enabled: boolean): void;
    private syncActivity;
    private resetActivity;
    private activityOf;
    private applyActivity;
    interact(kind: PetInteraction): Promise<PetInteractResult>;
    private gameplayDef;
    private gameplayState;
    private gameplayViewOf;
    private drainGameplayTreats;
    private commitGameplay;
    gameplayTouch(zone?: string): Promise<PetGameplayVerbResult>;
    gameplaySetMode(mode: string | null): Promise<PetGameplayVerbResult>;
    gameplayWorkTick(): Promise<PetGameplayVerbResult>;
    gameplayBuy(itemId: string): Promise<PetGameplayVerbResult>;
    setVisible(visible: boolean): Promise<{
        ok: true;
        display: PetDisplayConfig;
    }>;
    private persistedSkin;
    setSkin(skin: string | undefined): Promise<{
        ok: true;
        skin?: string;
    } | {
        ok: false;
        error: string;
    }>;
    setConfig(patch: Partial<PetDisplayConfig>): Promise<{
        ok: true;
        display: PetDisplayConfig;
    }>;
    setName(name: string): Promise<{
        ok: true;
        name: string;
    } | {
        ok: false;
        error: string;
    }>;
    applySettingsSection(section: PetSettingsSection): void;
    private syncSettingsFromPet;
    private rewardTurn;
    private rewardLegacyTurn;
    private view;
    private flush;
}
//# sourceMappingURL=service.d.ts.map