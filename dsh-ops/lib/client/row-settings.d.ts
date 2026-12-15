import type { SettingsProps } from './forms.js';
import type { PluginInstaller } from './detail.js';
import type { RuntimeRemote } from '../settings/runtime-contract.js';
export declare function RowSettings(props: SettingsProps & {
    plugins?: PluginInstaller;
    api: RuntimeRemote;
}): import("react").JSX.Element;
