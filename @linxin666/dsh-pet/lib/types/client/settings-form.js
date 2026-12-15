import { createSnapshotStore } from '@deepseek-ai/dsh-client-store';
export const TYPE_PAUSE_MS = 600;
export function numberField(field, constraints = {}) {
    const { integer = false, min } = constraints;
    return {
        field,
        entry: 'type',
        format: value => typeof value === 'number' ? String(value) : '',
        parse: (text) => {
            const trimmed = text.trim();
            if (trimmed === '')
                return { kind: 'clear' };
            const parsed = Number(trimmed);
            if (!Number.isFinite(parsed))
                return undefined;
            if (integer && !Number.isInteger(parsed))
                return undefined;
            if (min !== undefined && parsed < min)
                return undefined;
            return { kind: 'set', value: parsed };
        },
    };
}
export function textField(field, entry = 'type') {
    return {
        field,
        entry,
        format: value => typeof value === 'string' ? value : '',
        parse: (text) => {
            const trimmed = text.trim();
            return trimmed === '' ? { kind: 'clear' } : { kind: 'set', value: trimmed };
        },
    };
}
export function secretField(field) {
    return { ...textField(field), secret: true };
}
export function booleanField(field) {
    return {
        field,
        entry: 'pick',
        format: value => typeof value === 'boolean' ? String(value) : '',
        parse: (text) => {
            const trimmed = text.trim();
            if (trimmed === '')
                return { kind: 'clear' };
            if (trimmed === 'true')
                return { kind: 'set', value: true };
            if (trimmed === 'false')
                return { kind: 'set', value: false };
            return undefined;
        },
    };
}
export function choiceField(field, choices) {
    return {
        field,
        entry: 'pick',
        format: value => typeof value === 'string' && choices.includes(value) ? value : '',
        parse: (text) => {
            if (text === '')
                return { kind: 'clear' };
            return choices.includes(text) ? { kind: 'set', value: text } : undefined;
        },
    };
}
export class CardForm {
    scope;
    specs;
    staged = new Map();
    listeners = new Set();
    disposeForm;
    disposed = false;
    typePause;
    saving = false;
    saveQueued = false;
    failed = false;
    failedReason;
    constructor(scope, specs) {
        this.scope = scope;
        this.specs = new Map(specs.map(spec => [spec.field, spec]));
        this.disposeForm = scope.subscribe(() => { this.publish(); });
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        clearTimeout(this.typePause);
        this.disposeForm();
        this.listeners.clear();
    }
    bind(project) {
        const store = createSnapshotStore(project());
        this.listeners.add(() => { store.set(project()); });
        return store;
    }
    shell() {
        const snapshot = this.scope.getSnapshot();
        const plan = this.plan();
        return {
            available: snapshot.status !== 'loading',
            exposed: snapshot.status === 'ready',
            writable: snapshot.writable,
            dirty: plan.length > 0,
            invalid: plan.some(item => item.judge === undefined),
            saving: this.saving,
            failed: this.failed,
            ...this.failedReason === undefined ? {} : { failedReason: this.failedReason },
        };
    }
    field(field) {
        const spec = this.specOf(field);
        const staged = this.staged.get(field);
        if (staged === undefined) {
            return { text: spec.format(this.sectionValue(field)), overridden: this.stored(field), invalid: false };
        }
        const write = staged.clear ? { kind: 'clear' } : spec.parse(staged.text);
        return {
            text: staged.text,
            overridden: write?.kind === 'set',
            invalid: write === undefined,
        };
    }
    actions() {
        return {
            edit: (field, text) => { this.stage(field, { text, clear: false }); },
            resetField: (field) => {
                this.stage(field, { text: this.specOf(field).format(this.baseValue(field)), clear: true });
            },
            save: () => { this.applyNow(); },
            discard: () => {
                clearTimeout(this.typePause);
                if (this.staged.size === 0 && !this.failed)
                    return;
                this.staged.clear();
                this.failed = false;
                this.failedReason = undefined;
                this.publish();
            },
        };
    }
    async requestSave() {
        if (this.saving) {
            this.saveQueued = true;
            return;
        }
        await this.save();
        if (!this.saveQueued)
            return;
        this.saveQueued = false;
        await this.requestSave();
    }
    async save() {
        const plan = this.plan();
        const valid = plan.filter((item) => item.judge !== undefined);
        if (valid.length === 0 || this.saving)
            return;
        const pending = new Map();
        for (const item of valid)
            pending.set(item.field, this.staged.get(item.field));
        this.saving = true;
        this.failed = false;
        this.failedReason = undefined;
        this.publish();
        const ops = valid.map(item => item.op.op === 'set'
            ? { op: 'set', path: [item.field], value: item.op.value }
            : { op: 'unset', path: [item.field] });
        let failedReason;
        let accepted = false;
        try {
            accepted = await this.scope.mutate(ops);
        }
        catch (error) {
            failedReason = error instanceof Error ? error.message : String(error);
        }
        const landed = accepted && failedReason === undefined && valid.every(item => item.judge());
        for (const [field, before] of pending) {
            if (this.staged.get(field) !== before)
                continue;
            if (landed || before === undefined || before.clear || this.specOf(field).entry === 'pick')
                this.staged.delete(field);
        }
        this.saving = false;
        this.failed = !landed;
        this.failedReason = failedReason;
        this.publish();
    }
    plan() {
        const plan = [];
        for (const [field, staged] of this.staged) {
            const spec = this.specOf(field);
            if (staged.clear) {
                if (this.stored(field))
                    plan.push({ field, op: { field, op: 'unset' }, judge: () => this.landedUnset(field) });
                continue;
            }
            if (staged.text === spec.format(this.sectionValue(field)))
                continue;
            const write = spec.parse(staged.text);
            if (write === undefined)
                plan.push({ field, op: { field, op: 'unset' }, judge: undefined });
            else if (write.kind === 'clear')
                plan.push({ field, op: { field, op: 'unset' }, judge: () => this.landedUnset(field) });
            else
                plan.push({ field, op: { field, op: 'set', value: write.value }, judge: () => this.landedSet(field, write.value) });
        }
        return plan;
    }
    landedSet(field, value) {
        if (this.specOf(field).secret)
            return true;
        return this.userLayer()?.[field] === value;
    }
    landedUnset(field) {
        return !this.stored(field);
    }
    stage(field, edit) {
        this.staged.set(field, edit);
        this.failed = false;
        this.failedReason = undefined;
        this.publish();
        if (edit.clear || this.specOf(field).entry === 'pick') {
            this.applyNow();
            return;
        }
        clearTimeout(this.typePause);
        this.typePause = setTimeout(() => { this.applyNow(); }, TYPE_PAUSE_MS);
    }
    applyNow() {
        clearTimeout(this.typePause);
        this.typePause = undefined;
        if (this.disposed)
            return;
        void this.requestSave();
    }
    specOf(field) {
        const spec = this.specs.get(field);
        if (spec === undefined)
            throw new Error(`settings card has no field ${field}`);
        return spec;
    }
    snapshotOf() {
        return this.scope.getSnapshot();
    }
    sectionValue(field) {
        return this.snapshotOf().value?.[field];
    }
    baseValue(field) {
        return this.snapshotOf().base?.[field];
    }
    userLayer() {
        return this.snapshotOf().user;
    }
    stored(field) {
        const user = this.userLayer();
        return user !== undefined && Object.hasOwn(user, field);
    }
    publish() {
        for (const listener of this.listeners)
            listener();
    }
}
