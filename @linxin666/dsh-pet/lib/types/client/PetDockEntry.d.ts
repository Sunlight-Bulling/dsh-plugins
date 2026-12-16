import { type ReactElement } from 'react';
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client';
import type { PetStoreInstance } from './pet-store.ts';
import { type GameplayApi } from './gameplay-hud.tsx';
import { NS } from './locales.ts';
export interface PetInjected {
    store: PetStoreInstance;
    ensure: () => void;
    pet: () => void;
    feed: () => void;
    hide: () => void;
    summon: () => void;
    dragEnd: (right: number, bottom: number) => void;
    rename: (name: string) => void;
    panelAction: (id: string) => void;
    openSession: (sessionId: string) => void;
    feedbackDone: () => void;
    gameplay: GameplayApi;
}
export type PetDockEntryProps = PetInjected & PropsLocale<typeof NS> & {
    portalTarget?: Element;
    lang?: string;
};
export declare function PetDockEntry(props: PetDockEntryProps): ReactElement;
//# sourceMappingURL=PetDockEntry.d.ts.map