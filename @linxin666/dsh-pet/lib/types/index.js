import z from '@deepseek-ai/schemastery';
import { DEFAULT_STATUS_BUBBLE_MODE, PET_SETTINGS_NAMESPACE, PetService, STATUS_BUBBLE_MODES, statusBubbleMode } from "./service.js";
import { makePetRoutes } from "./routes.js";
import { loadPetRegistry, petPackageRoot } from "./registry.js";
import { BUBBLE_SCALE_MAX, BUBBLE_SCALE_MIN, DEFAULT_PET_ID, DISPLAY_INSET_MAX, DISPLAY_SIZE_MAX, DISPLAY_SIZE_MIN } from "./persist.js";
import { mountOnce } from "./mount-once.js";
export { PetService, MAX_SESSION_BUBBLES, DEFAULT_STATUS_BUBBLE_MODE, STATUS_BUBBLE_MODES, statusBubbleMode } from "./service.js";
export { MAX_PANEL_ACTIONS, PanelActionRegistry, normalizePanelAction } from "./panel-actions.js";
export { AFFINITY_MAX, AFFINITY_RANKS, applyInteraction, applyTurnReward, emptyAffinity, rankOf, } from "./affinity.js";
export { animationForPhase, PetStateMachine, rowOf, } from "./state.js";
export { consumeTreat, defaultTreatConfig, emptyTreatLedger, settleTreatGrants, } from "./treats.js";
export { BUILTIN_REMARKS, REMARK_KINDS, REMARK_LINE_MAX, REMARK_LINES_MAX, RemarkPicker, builtinRemark, normalizePetRemarks, } from "./remarks.js";
export { DEFAULT_PET_ID, DEFAULT_PET_NAME, PET_NAME_MAX_LENGTH, defaultDisplayConfig, emptyPersist, loadPetPersist, petHomeDir, savePetPersist, } from "./persist.js";
export { DEFAULT_FRAME_COUNTS, DEFAULT_PET_CELL, DEFAULT_PET_COLUMNS, DEFAULT_PET_ROW_COUNT, DEFAULT_TRACK_PATTERNS, PET_ROW_ORDER, codexPetsDir, loadPetRegistry, petEntryView, petPackageRoot, resolvePetManifest, } from "./registry.js";
export { makePetRoutes, PET_API_PREFIX, PET_ASSET_PREFIX, } from "./routes.js";
export const name = 'pet';
export const inject = ['webServer'];
export const PET_FORM_DEFAULTS = {
    visible: true,
    size: 160,
    right: 24,
    bottom: 20,
    bubbleScale: 1,
    petId: DEFAULT_PET_ID,
    enabled: true,
    decorationEnabled: true,
    statusBubbles: DEFAULT_STATUS_BUBBLE_MODE,
};
export const Config = z.object({
    visible: z.boolean().default(PET_FORM_DEFAULTS.visible).volatile(),
    size: z.number().step(1).min(DISPLAY_SIZE_MIN).max(DISPLAY_SIZE_MAX).default(PET_FORM_DEFAULTS.size).volatile(),
    right: z.number().step(1).min(0).max(DISPLAY_INSET_MAX).default(PET_FORM_DEFAULTS.right).volatile(),
    bottom: z.number().step(1).min(0).max(DISPLAY_INSET_MAX).default(PET_FORM_DEFAULTS.bottom).volatile(),
    bubbleScale: z.number().step(0.05).min(BUBBLE_SCALE_MIN).max(BUBBLE_SCALE_MAX).default(PET_FORM_DEFAULTS.bubbleScale).volatile(),
    petId: z.string().volatile(),
    enabled: z.boolean().default(PET_FORM_DEFAULTS.enabled).volatile(),
    decorationEnabled: z.boolean().default(PET_FORM_DEFAULTS.decorationEnabled).volatile(),
    statusBubbles: z.union([...STATUS_BUBBLE_MODES]).default(PET_FORM_DEFAULTS.statusBubbles).volatile(),
});
function readLive(field, fallback) {
    if (field === undefined)
        return fallback;
    const ref = field;
    return typeof ref.get === 'function' ? ref.get() ?? fallback : field;
}
function displayField(key, live, persisted, committed) {
    const explicit = committed[key];
    if (explicit !== undefined)
        return explicit;
    const value = readLive(live, PET_FORM_DEFAULTS[key]);
    if (value !== PET_FORM_DEFAULTS[key])
        return value;
    const kept = persisted[key];
    return kept === undefined ? value : kept;
}
export function petSettingsSection(config, fallbackPetId, persisted = {}, committed = {}) {
    const enabled = readLive(config.enabled, PET_FORM_DEFAULTS.enabled);
    return {
        visible: displayField('visible', config.visible, persisted, committed),
        size: displayField('size', config.size, persisted, committed),
        right: displayField('right', config.right, persisted, committed),
        bottom: displayField('bottom', config.bottom, persisted, committed),
        bubbleScale: displayField('bubbleScale', config.bubbleScale, persisted, committed),
        petId: readLive(config.petId, fallbackPetId),
        enabled,
        decorationEnabled: readLive(config.decorationEnabled, PET_FORM_DEFAULTS.decorationEnabled),
        statusBubbles: statusBubbleMode(readLive(config.statusBubbles, undefined)),
    };
}
const PET_SETTINGS_ROW_IDS = ['web-ui-pet', 'ui-pet', PET_SETTINGS_NAMESPACE];
function servedRow(ctx) {
    try {
        const settings = ctx.get('settings', false);
        if (settings === undefined)
            return undefined;
        const rows = settings.describe();
        for (const id of PET_SETTINGS_ROW_IDS) {
            const row = rows.find(candidate => candidate.ns === id);
            if (row !== undefined)
                return row;
        }
        return undefined;
    }
    catch {
        return undefined;
    }
}
export const apply = mountOnce('@linxin666/dsh-pet', applyImpl);
function applyImpl(ctx, config = {}) {
    const registry = config.registry
        ?? loadPetRegistry({
            packageRoot: petPackageRoot(import.meta.url),
            ...(config.pets === undefined ? {} : { extra: config.pets }),
        });
    const service = new PetService(ctx, {
        ...config,
        enabled: readLive(config.enabled, PET_FORM_DEFAULTS.enabled),
        decorationEnabled: readLive(config.decorationEnabled, PET_FORM_DEFAULTS.decorationEnabled),
        statusBubbles: statusBubbleMode(readLive(config.statusBubbles, undefined)),
        registry,
    });
    service.settingsNamespaceProvider = () => servedRow(ctx)?.ns;
    const current = () => petSettingsSection(config, service.selectedPetId(), service.display(), servedRow(ctx)?.user);
    const routes = makePetRoutes({ service, ctx });
    let disposeRoutes;
    const syncRoutes = () => {
        const enabled = current().enabled ?? true;
        if (disposeRoutes === undefined && enabled) {
            disposeRoutes = ctx.effect(() => {
                const disposers = routes.map((route) => ctx.webServer.register(route));
                return () => { for (const dispose of disposers)
                    dispose(); };
            }, 'pet: routes');
        }
        else if (disposeRoutes !== undefined && !enabled) {
            disposeRoutes();
            disposeRoutes = undefined;
        }
    };
    const syncSettings = () => {
        const section = current();
        service.applySettingsSection(section);
        service.setEnabled(section.enabled ?? true);
        syncRoutes();
    };
    ctx.on('loader/volatile-update', () => { syncSettings(); });
    ctx.inject(['settings'], (settingsCtx) => {
        settingsCtx.effect(() => {
            try {
                return settingsCtx.settings.configure({ auto: false }, ctx.fiber);
            }
            catch {
                return () => { };
            }
        }, 'pet: settings page policy');
    });
    syncSettings();
}
