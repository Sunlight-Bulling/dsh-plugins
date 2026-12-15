const CORE_URL = '/api/pet/runtime/live2dcubismcore.min.js';
const VENDOR_URL = '/api/pet/runtime/live2d-vendor.js';
const defaultInjector = (src) => new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = src;
    tag.onload = () => resolve();
    tag.onerror = () => reject(new Error('script failed to load: ' + src));
    document.head.appendChild(tag);
});
let corePromise;
let vendorPromise;
export function ensureCubismCore(probe = {}) {
    if (typeof window !== 'undefined' && window.Live2DCubismCore !== undefined)
        return Promise.resolve(true);
    if (probe.inject !== undefined) {
        return probe.inject(CORE_URL)
            .then(() => typeof window !== 'undefined' && window.Live2DCubismCore !== undefined)
            .catch(() => false);
    }
    corePromise ??= defaultInjector(CORE_URL)
        .then(() => typeof window !== 'undefined' && window.Live2DCubismCore !== undefined)
        .catch(() => false);
    return corePromise;
}
export function ensureLive2dVendor(probe = {}) {
    if (typeof window !== 'undefined' && window.__dshPetLive2d !== undefined)
        return Promise.resolve(window.__dshPetLive2d);
    if (probe.inject !== undefined) {
        return probe.inject(VENDOR_URL)
            .then(() => typeof window !== 'undefined' ? window.__dshPetLive2d : undefined)
            .catch(() => undefined);
    }
    vendorPromise ??= defaultInjector(VENDOR_URL)
        .then(() => typeof window !== 'undefined' ? window.__dshPetLive2d : undefined)
        .catch(() => undefined);
    return vendorPromise;
}
export function resetLive2dRuntime() {
    corePromise = undefined;
    vendorPromise = undefined;
}
