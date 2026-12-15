import { type ReactElement, type ReactNode } from 'react';
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client';
import type { PetDefinition } from '../../registry.ts';
import type { ActivityPhase } from '../../state.ts';
import { type DragStream } from '../drag-stream.ts';
import type { GameplayBus } from '../gameplay-hud.tsx';
import type { NS } from '../locales.ts';
export declare function PetRendererSwitch(props: {
    definition: PetDefinition;
    phase: ActivityPhase;
    onPet: () => void;
    drag?: DragStream;
    bus?: GameplayBus;
    t: PropsLocale<typeof NS>['t'];
    children?: ReactNode;
}): ReactElement;
//# sourceMappingURL=PetRendererSwitch.d.ts.map