import { PetSettingsSection } from "./PetSettingsCard.js";
import { NS } from "./locales.js";
import { installWebExtensionPage } from "./web-extension-page.js";
export function installPetSettingsRegistration(ctx, controller) {
    return installWebExtensionPage(ctx, {
        key: 'pet',
        order: 130,
        locale: NS,
        label: () => ctx.locale.bind(NS)('settings.title'),
        inject: () => controller.inject(),
        component: PetSettingsSection,
    });
}
