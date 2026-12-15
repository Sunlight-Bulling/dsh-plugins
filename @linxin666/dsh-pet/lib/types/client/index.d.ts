import type { Context as ClientContext } from '@deepseek-ai/cordis';
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client';
export declare const inject: string[];
export type { PetInjected, PetDockEntryProps } from './PetDockEntry.tsx';
export type { PetSpriteProps } from './PetSprite.tsx';
export type { PetUiState, PetFeedback } from './pet-store.ts';
export type { PetSettingsCardFace, PetSettingsCardState } from './PetSettingsCard.tsx';
export type { PetSettingsSectionProps } from './PetSettingsCard.tsx';
export type { PetDefinition } from '../registry.ts';
declare module '@deepseek-ai/cordis' {
    interface Context {
        webUiSettings?: {
            bind<S>(spec: {
                namespace: string;
                decode?: (section: unknown) => S | undefined;
            }): ConfigForm<S>;
        };
    }
}
export declare const BINDER_RETRY_MS = 250;
export declare function apply(ctx: ClientContext): void;
//# sourceMappingURL=index.d.ts.map