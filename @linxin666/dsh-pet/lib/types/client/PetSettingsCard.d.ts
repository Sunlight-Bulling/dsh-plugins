import { type ReactNode } from 'react';
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client';
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client';
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store';
import { type PetPreviewDefinition } from './PetPreview.tsx';
import { type CardActions, type CardShell, type FieldState as CardFieldState } from './settings-form.ts';
export interface PetSettings {
    enabled?: boolean;
    visible?: boolean;
    size?: number;
    right?: number;
    bottom?: number;
    bubbleScale?: number;
    petId?: string;
    decorationEnabled?: boolean;
    statusBubbles?: string;
}
export interface PetSettingsCardState extends CardShell {
    petSelectionFallback: boolean;
    enabled: CardFieldState;
    visible: CardFieldState;
    size: CardFieldState;
    right: CardFieldState;
    bottom: CardFieldState;
    bubbleScale: CardFieldState;
    petId: CardFieldState;
    decorationEnabled: CardFieldState;
    statusBubbles: CardFieldState;
    petChoices: readonly {
        value: string;
        label: string;
    }[];
    petPreviews: readonly PetPreviewDefinition[];
}
export interface PetSettingsCardFace extends CardActions {
    hooks: {
        petSettingsCard: SnapshotStore<PetSettingsCardState>;
    };
    refreshPets(): void;
}
export declare const SIZE_RANGE: {
    min: number;
    max: number;
    step: number;
};
export declare const INSET_RANGE: {
    min: number;
    max: number;
    step: number;
};
export declare const BUBBLE_SCALE_RANGE: {
    min: number;
    max: number;
    step: number;
};
export declare class PetSettingsCardController {
    private readonly form;
    private readonly store;
    private readonly petChoices;
    private readonly petLabels;
    private petPreviews;
    private selectedPetId;
    private selectedVisible;
    private stagedPetId;
    private stagedVisible;
    private savingPet;
    private fallbackQueued;
    private petSaveFailed;
    private loaded;
    private loading;
    private attempts;
    private disposed;
    private pendingTimer;
    constructor(scope: ConfigForm<PetSettings>);
    private loadPets;
    refreshPets(): void;
    private loadPetState;
    private fallback;
    private fallbackVisible;
    private saveFallback;
    private projection;
    inject(): PetSettingsCardFace;
    dispose(): void;
}
export type PetSettingsCardProps = PropsLocale<'pet'> & InjectFace<PetSettingsCardFace>;
export declare function PetSettingsCard(props: PetSettingsCardProps): import("react").JSX.Element;
export type PetSettingsSectionProps = (PropsRuntime<'settings.section'> | PropsRuntime<'web-ui.extension'>) & PropsLocale<'pet'> & InjectFace<PetSettingsCardFace>;
export declare function PetSettingsSection(props: PetSettingsSectionProps): ReactNode;
//# sourceMappingURL=PetSettingsCard.d.ts.map