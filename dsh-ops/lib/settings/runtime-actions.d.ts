import type { TypertGatewayBinding } from '../adapter/dsh/types.js';
import type { UpgradeProcessResult } from '../shells/pwsh-upgrade.js';
import type { WizardActions } from './wizard-actions.js';
import type { WizardCatalog, WizardChoice, WizardResult } from './wizard-contract.js';
import type { DefaultPresetResult, RuntimeAction, RuntimePlan, RuntimeResult, RuntimeSnapshot, RuntimeSelection, RuntimeSelectionRequest } from './runtime-contract.js';
export type RuntimeProcessRunner = (argv: readonly string[], signal: AbortSignal) => Promise<UpgradeProcessResult>;
export interface RuntimeActionOptions {
    run: RuntimeProcessRunner;
    env?: NodeJS.ProcessEnv;
    platform?: NodeJS.Platform;
    arch?: string;
    now?: () => number;
    /** The composed row configuration the mounted fiber owns, for the shell resolutions. */
    config?: () => unknown;
    /** The one-shot default-preset action; absent when the preset is not registered. */
    applyDefaultPreset?: () => Promise<DefaultPresetResult>;
    /** The catalog wizard; absent in fixtures that only exercise the shell actions. */
    wizard?: WizardActions;
}
export declare class RuntimeActions {
    readonly typertRemote: TypertGatewayBinding<this>;
    private readonly options;
    private readonly plans;
    private readonly lifetime;
    private busy;
    private readonly active;
    constructor(options: RuntimeActionOptions);
    /**
     * The catalog wizard's routes. A deployment without the wizard answers the page's
     * call instead of throwing a gateway error, so the card can say what is missing.
     * @returns the dropdown contents.
     */
    wizardModels(): Promise<WizardCatalog>;
    /**
     * Ask one model for catalog entries. The only call in this package that spends the
     * operator's model quota, which is why it exists solely behind an explicit click.
     * @param choice - the route the operator picked.
     * @returns what was written, or why nothing was.
     */
    wizardRun(choice: WizardChoice): Promise<WizardResult>;
    /**
     * Remember one route without calling it.
     * @param choice - the route to store.
     * @returns the refreshed list.
     */
    wizardRemember(choice: WizardChoice): Promise<WizardCatalog>;
    snapshot(): RuntimeSnapshot;
    /**
     * Every Bash-publishing mode's own resolution, resolved from the same row config the fiber mounted.
     * A mode that cannot be resolved reports why instead of borrowing another's answer.
     * @returns one view per Bash-publishing built-in mode, in page order.
     */
    private modeViews;
    select(request: RuntimeSelectionRequest): RuntimeSelection;
    /**
     * Make OPS (PTC) the default preset for new sessions, exactly once.
     *
     * This is the only path that writes the profile default: no apply, remount or
     * unload touches it, so an operator choice can never be overridden behind their back.
     * @returns what the preset registration reported; never throws.
     */
    applyDefaultPreset(): Promise<DefaultPresetResult>;
    private preview;
    plan(action: RuntimeAction): RuntimePlan;
    execute(id: string, signal: AbortSignal): Promise<RuntimeResult>;
    private executePlan;
    dispose(): Promise<void>;
}
