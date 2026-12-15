import type { ReactNode, ReactPortal } from 'react';
import type { TranslateNS } from '@deepseek-ai/dsh-client-ui-slots/client';
import { type PetDisplayConfig } from '../persist.ts';
import type { PetStateView } from '../service.ts';
import type { PetDefinition } from '../registry.ts';
import type { GameplayBus } from './gameplay-hud.ts';
import type { PetFeedback } from './pet-store.ts';
import { NS } from './locales.ts';
export interface PetSpriteProps {
    snapshot: PetStateView | null;
    definition: PetDefinition;
    display: PetDisplayConfig;
    feedback: PetFeedback | null;
    onPet: () => void;
    onFeed: () => void;
    onHide: () => void;
    onDragEnd: (right: number, bottom: number) => void;
    onDraggingChange?: (dragging: boolean) => void;
    onRename: (name: string) => void;
    onPanelAction: (id: string) => void;
    onOpenSession: (sessionId: string) => void;
    onFeedbackDone: () => void;
    visual?: ReactNode;
    hud?: ReactNode;
    onGameplayTap?: (fractionX: number, fractionY: number) => void;
    onGameplayMenu?: () => void;
    dragDisabled?: boolean;
    bus?: GameplayBus;
    portalTarget?: Element;
    t: TranslateNS<typeof NS>;
    lang?: string;
}
export declare function PetSprite(props: PetSpriteProps): ReactPortal;
//# sourceMappingURL=PetSprite.d.ts.map