/** The card edits host-side preset settings; no client field mutates the preset directly. */
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client';
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store';
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client';
import { type CardActions, type CardShell, type FieldSpec, type FieldState as CardFieldState } from './settings-form.ts';
/** Blank clears the list; a malformed entry keeps the draft unwritten. */
export declare function pagedToolPatternsField(field: string): FieldSpec;
export declare const PRESENTATION_CHOICES: readonly ['ptc', 'native'];
export interface LiangShenSettings {
    enabled?: boolean;
    announceToAgent?: boolean;
    presentation?: string;
    dispatcher?: boolean;
    pagedToolPatterns?: string;
    idleReclaimSteps?: number;
}
export interface LiangShenSettingsCardState extends CardShell {
    enabled: CardFieldState;
    announceToAgent: CardFieldState;
    presentation: CardFieldState;
    dispatcher: CardFieldState;
    pagedToolPatterns: CardFieldState;
    idleReclaimSteps: CardFieldState;
}
export interface LiangShenSettingsCardFace extends CardActions {
    hooks: {
        liangShenSettingsCard: SnapshotStore<LiangShenSettingsCardState>;
    };
}
export declare class LiangShenSettingsCardController {
    private readonly form;
    private readonly store;
    constructor(scope: ConfigForm<LiangShenSettings>);
    private projection;
    inject(): LiangShenSettingsCardFace;
    dispose(): void;
}
export type LiangShenSettingsCardProps = PropsRuntime<'web-ui.plugin.item'> & PropsLocale<'liangshen'> & InjectFace<LiangShenSettingsCardFace>;
export declare function LiangShenSettingsCard(props: LiangShenSettingsCardProps): import("react").JSX.Element;
