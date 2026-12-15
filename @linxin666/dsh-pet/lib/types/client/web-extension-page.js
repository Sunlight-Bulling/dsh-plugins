const SETTINGS_SECTION = 'settings.section';
const WEB_EXTENSION_SLOT = 'web-ui.extension';
function serviceOf(ctx) {
    if (typeof ctx.get !== 'function')
        return undefined;
    try {
        const candidate = ctx.get('webUiExtensions');
        return candidate !== null
            && typeof candidate === 'object'
            && typeof candidate.sectionId === 'string'
            && typeof candidate.registerPage === 'function'
            ? candidate
            : undefined;
    }
    catch {
        return undefined;
    }
}
function warn(seat, error) {
    try {
        console.warn(`[dsh-web-settings] page "${seat}" could not be mounted`, error);
    }
    catch {
    }
}
export function installWebExtensionPage(ctx, page) {
    let dispose;
    let current;
    let reconciling = false;
    let disposed = false;
    const present = (seat) => {
        if (typeof ctx.slots.entries !== 'function')
            return current === seat;
        const slot = seat === 'integrated' ? WEB_EXTENSION_SLOT : SETTINGS_SECTION;
        return ctx.slots.entries(slot).some(entry => entry.component === page.component
            && (seat === 'integrated' ? entry.options.key : entry.options.id) === page.key);
    };
    const registerSeat = (seat) => {
        if (seat === 'integrated') {
            const service = serviceOf(ctx);
            if (service === undefined)
                throw new Error('webUiExtensions service is unavailable');
            return service.registerPage(page);
        }
        return ctx.slots.register({
            name: SETTINGS_SECTION,
            id: page.key,
            order: page.order,
            label: page.label,
            locale: page.locale,
            inject: page.inject,
            ...(page.children === undefined ? {} : { children: page.children }),
        }, page.component);
    };
    const reconcile = () => {
        if (disposed || reconciling)
            return;
        const target = serviceOf(ctx) === undefined ? 'legacy' : 'integrated';
        if (current === target && present(target))
            return;
        const slot = target === 'integrated' ? WEB_EXTENSION_SLOT : SETTINGS_SECTION;
        if (typeof ctx.slots.spec === 'function' && ctx.slots.spec(slot) === undefined)
            return;
        reconciling = true;
        const previous = current;
        const disposePrevious = dispose;
        current = undefined;
        dispose = undefined;
        disposePrevious?.();
        try {
            dispose = registerSeat(target);
            current = target;
        }
        catch (error) {
            warn(target, error);
            if (previous !== undefined && previous !== target) {
                try {
                    dispose = registerSeat(previous);
                    current = previous;
                }
                catch (restoreError) {
                    warn(previous, restoreError);
                }
            }
        }
        finally {
            reconciling = false;
        }
    };
    if (typeof ctx.on === 'function') {
        try {
            ctx.on('slots/changed', reconcile);
        }
        catch { }
    }
    reconcile();
    return () => {
        if (disposed)
            return;
        disposed = true;
        dispose?.();
        dispose = undefined;
        current = undefined;
    };
}
