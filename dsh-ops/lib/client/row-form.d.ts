import type { ReactElement } from 'react';
import type { RuntimeRemote, RuntimeSnapshot } from '../settings/runtime-contract.js';
import type { SettingsProps } from './forms.js';
/** The subset of the native Switch this page binds. */
export interface SwitchBinding {
    (props: {
        checked: boolean;
        label: string;
        disabled?: boolean;
        /**
         * Localized hover text, typically why the toggle is locked. `| undefined` is
         * deliberate: it matches the Host's own declaration so a render site can
         * forward an absent title instead of inventing one (R-09).
         */
        title?: string | undefined;
        onChange(checked: boolean): void;
    }): ReactElement;
}
/** What the executor card reads: the Host's own resolution and its one write-validation call. */
export interface ExecutorSurface {
    readonly api: RuntimeRemote;
    readonly snapshot: RuntimeSnapshot | undefined;
    readonly busy: boolean;
    refresh(): void;
}
/** Configuration page of the row; `row-settings.tsx` binds the native Switch. */
export declare function RowForm(props: SettingsProps & {
    Switch: SwitchBinding;
    pwsh7Installed?: boolean;
    executor: ExecutorSurface;
}): import("react").JSX.Element;
