import { type ReactElement } from 'react';
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client';
import type { PetDefinition } from '../registry.ts';
import type { PetGameplayVerbResult } from '../service.ts';
import { type PetRoamDirection } from '../gameplay.ts';
import type { PetStoreInstance } from './pet-store.ts';
import type { DragStream } from './drag-stream.ts';
import type { NS } from './locales.ts';
export interface GameplayApi {
    touch: (zone?: string) => Promise<PetGameplayVerbResult>;
    setMode: (mode: string | null) => Promise<PetGameplayVerbResult>;
    workTick: () => Promise<PetGameplayVerbResult>;
    buy: (item: string) => Promise<PetGameplayVerbResult>;
    setSkin: (skin: string | undefined) => Promise<{
        ok: boolean;
        error?: string;
    }>;
}
export interface GameplayBus {
    setTrack?: (track?: string) => void;
    setIdleTrack?: (track?: string) => void;
    idleTrack?: string;
    tap?: (fx: number, fy: number) => void;
    openCard?: (open?: boolean) => void;
    walk?: (direction: PetRoamDirection, distance: number, speed: number) => number;
}
export declare function GameplayHud(props: {
    definition: PetDefinition;
    store: PetStoreInstance;
    api: GameplayApi;
    bus: GameplayBus;
    drag: DragStream;
    t: PropsLocale<typeof NS>['t'];
}): ReactElement | null;
//# sourceMappingURL=gameplay-hud.d.ts.map