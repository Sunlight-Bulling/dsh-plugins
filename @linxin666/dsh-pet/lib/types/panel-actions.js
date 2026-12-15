export const MAX_PANEL_ACTIONS = 8;
const ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const LABEL_MAX = 24;
const TITLE_MAX = 80;
function boundedString(value, max) {
    if (typeof value !== 'string')
        return undefined;
    const trimmed = value.trim();
    if (trimmed === '')
        return undefined;
    return trimmed.length <= max ? trimmed : trimmed.slice(0, max);
}
export function normalizePanelAction(input) {
    if (typeof input !== 'object' || input === null)
        return undefined;
    const data = input;
    const id = typeof data.id === 'string' ? data.id.trim() : undefined;
    if (id === undefined || !ID_PATTERN.test(id))
        return undefined;
    const label = boundedString(data.label, LABEL_MAX);
    if (label === undefined)
        return undefined;
    const title = boundedString(data.title, TITLE_MAX);
    const order = typeof data.order === 'number' && Number.isFinite(data.order) ? data.order : 0;
    return {
        id,
        label,
        ...(title === undefined ? {} : { title }),
        order,
    };
}
export class PanelActionRegistry {
    actions = new Map();
    register(input) {
        const registration = (typeof input === 'object' && input !== null ? input : {});
        const view = normalizePanelAction(registration);
        if (view === undefined)
            throw new Error('[dsh-pet] invalid panel action: id and label are required');
        if (typeof registration.onSelect !== 'function') {
            throw new Error('[dsh-pet] invalid panel action: onSelect must be a function');
        }
        if (!this.actions.has(view.id) && this.actions.size >= MAX_PANEL_ACTIONS) {
            throw new Error('[dsh-pet] panel action limit reached: ' + MAX_PANEL_ACTIONS);
        }
        const entry = { view, onSelect: registration.onSelect };
        this.actions.set(view.id, entry);
        return () => {
            if (this.actions.get(view.id) === entry)
                this.actions.delete(view.id);
        };
    }
    views() {
        return [...this.actions.values()]
            .map(entry => entry.view)
            .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
    }
    async select(id, context) {
        const entry = this.actions.get(id);
        if (entry === undefined)
            return false;
        await entry.onSelect(context);
        return true;
    }
    clear() {
        this.actions.clear();
    }
}
