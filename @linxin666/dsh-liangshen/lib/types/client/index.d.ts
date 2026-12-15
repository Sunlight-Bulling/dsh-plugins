/**
 * Mount the lever only for blank sessions and treat missing slots or Remote
 * services as inert so this plugin cannot break GUI boot.
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis';
import type { ConfigForm, ConfigForms } from '@deepseek-ai/dsh-client-ui-settings/client';
import { type LiangShenSettings } from './LiangShenSettingsCard.tsx';
import { type LiangShenKey } from './locales.ts';
export declare const NS = "liangshen";
export declare const SETTINGS_NAMESPACE = "liangshen";
/**
 * An unanswered describe mirror is not evidence of absence. Prefer the
 * aggregate row id, and keep the namespace only when the mirror proves this
 * package's standalone row is served.
 */
export declare function servedEntryId(forms: ConfigForms): string;
export declare function bindSettingsForm(ctx: ClientContext): ConfigForm<LiangShenSettings>;
export interface SettingsPluginItemOwnerProps {
    children?: never;
}
declare module '@deepseek-ai/dsh-client-ui-slots/client' {
    interface SlotMap {
        'web-ui.plugin.item': {
            kind: 'list';
            scope: 'root';
            owner: SettingsPluginItemOwnerProps;
        };
    }
}
declare module '@deepseek-ai/cordis' {
    interface Context {
        webUiSettings?: {
            bind<S>(spec: LiangShenFormSpec<S>): ConfigForm<S>;
        };
    }
}
export interface LiangShenFormSpec<T> {
    namespace: string;
    decode?: (section: unknown) => T | undefined;
}
/**
 * Declare both `remote` and `remote.agentPresets`; a nested service does not
 * inject its parent.
 */
export declare const inject: string[];
declare module '@deepseek-ai/dsh-client-ui-slots/client' {
    interface LocaleNamespaceMap {
        'liangshen': LiangShenKey;
    }
}
export { LiangShenLever } from './LiangShenLever.tsx';
export { LeverController, type LeverFace, type LeverSnapshot } from './lever-controller.ts';
export { LIANGSHEN_PRESET_ID, leverState, restoreTarget, type LeverFacts, type LeverState } from '../core/lever.ts';
export declare function apply(ctx: ClientContext): void;
