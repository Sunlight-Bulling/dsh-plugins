import { type ReactElement } from 'react';
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client';
import type { PetDefinition } from '../../../registry.ts';
import type { ActivityPhase } from '../../../state.ts';
import type { NS } from '../../locales.ts';
export declare function Live2dVisualMount(props: {
    definition: PetDefinition;
    phase: ActivityPhase;
    onPet: () => void;
    t: PropsLocale<typeof NS>['t'];
}): ReactElement;
//# sourceMappingURL=Live2dVisualMount.d.ts.map