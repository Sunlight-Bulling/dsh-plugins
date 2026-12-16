import { type ReactNode } from 'react';
import type { CardShell } from './settings-form.ts';
export declare const CARD_COPY_KEYS: readonly ["settings.collapse", "settings.expand", "settings.notExposed", "settings.readOnly", "settings.saveFailed"];
export type CardCopyKey = (typeof CARD_COPY_KEYS)[number];
export type SettingsCardKey<TKey extends string = string> = TKey | CardCopyKey;
export interface PluginSettingsCardProps<TKey extends string = string> {
    t: (key: SettingsCardKey<TKey>, params?: Record<string, string | number>) => string;
    titleKey: TKey;
    descriptionKey: TKey;
    descriptionNode?: ReactNode;
    descriptionTitleKey?: TKey;
    icon?: ReactNode;
    state: CardShell;
    onSave: () => void;
    onDiscard: () => void;
    titleId?: string;
    headerOnly?: boolean;
    defaultOpen?: boolean;
    alwaysOpen?: boolean;
    hideFooter?: boolean;
    headerAction?: ReactNode;
    renderChildrenWhenNotExposed?: boolean;
    hideNotExposedNotice?: boolean;
    density?: 'nested';
    children: ReactNode;
}
export declare function PluginSettingsCard<TKey extends string = string>(props: PluginSettingsCardProps<TKey>): import("react").JSX.Element | null;
export interface FieldProps {
    id: string;
    label: string;
    hint: string;
    hintTitle?: string;
    text: string;
    overridden: boolean;
    invalid: boolean;
    overriddenLabel: string;
    resetLabel: string;
    invalidLabel: string;
    disabled: boolean;
    onEdit: (text: string) => void;
    onReset: () => void;
}
export declare function ValueField(props: FieldProps & {
    numeric?: boolean;
    placeholder?: string;
    range?: {
        min: number;
        max: number;
        step: number;
    };
}): import("react").JSX.Element;
interface SelectOption {
    value: string;
    label: string;
}
export declare function SelectField(props: {
    id: string;
    options: ReadonlyArray<SelectOption>;
    value: string;
    disabled: boolean;
    invalid: boolean;
    onEdit: (text: string) => void;
}): import("react").JSX.Element;
export declare function SegmentField(props: {
    id: string;
    label: string;
    options: ReadonlyArray<SelectOption>;
    value: string;
    disabled: boolean;
    invalid: boolean;
    onEdit: (text: string) => void;
}): import("react").JSX.Element;
export type FieldPresentation = 'select' | 'segment';
export declare function BooleanField(props: FieldProps & {
    inheritLabel: string;
    onLabel: string;
    offLabel: string;
    presentation?: FieldPresentation;
}): import("react").JSX.Element;
export declare function ChoiceField(props: FieldProps & {
    inheritLabel: string;
    choices: ReadonlyArray<{
        value: string;
        label: string;
    }>;
    presentation?: FieldPresentation;
}): import("react").JSX.Element;
export declare function ToggleSwitch(props: {
    labelledBy?: string;
    ariaLabel?: string;
    checked: boolean;
    disabled?: boolean;
    onChange: (next: boolean) => void;
}): import("react").JSX.Element;
export {};
//# sourceMappingURL=PluginSettingsCard.d.ts.map