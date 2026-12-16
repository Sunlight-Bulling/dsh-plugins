/**
 * Selects the family seat from the dsh-web-settings service, never from seat declaration.
 * Official seats exist before external plugins apply, so probing them misroutes every card in family deployments.
 * Reconciles on slots/changed because the group may load later; the old entry is disposed before replacement.
 * Structural context types keep the shared tree independent of the client SDK.
 */
export declare const FAMILY_PLUGIN_CARD_SEAT = "web-ui.plugin.item";
export declare const OFFICIAL_PLUGIN_CARD_SEAT = "plugins.bundle.config";
export declare const FAMILY_GROUP_SERVICE = "webUiSettings";
export interface PluginCardSlots {
    register(options: never, component: never): unknown;
    /** Optional declaration probe; the target seat may appear after this plugin applies. */
    spec?(key: string): unknown;
}
export interface PluginCardContext {
    slots: PluginCardSlots;
    get?(name: string): unknown;
    on?(event: never, listener: never): unknown;
}
export interface SettingsPluginItemOwnerProps {
    /** The family seat supplies no owner props. */
    children?: never;
}
export interface PluginCardSeat {
    /** Bundle package name used by the official keyed seat. */
    bundle: string;
    id: string;
    order?: number;
    label?: () => string;
    locale: string;
    children?: Record<string, unknown>;
    inject?: () => object;
    /** Runtime-composed seat props force an erased component type; callers keep precise typing. */
    component: unknown;
}
export declare function familyGroupLoaded(ctx: PluginCardContext): boolean;
export declare function installPluginCard(ctx: PluginCardContext, seat: PluginCardSeat): void;
