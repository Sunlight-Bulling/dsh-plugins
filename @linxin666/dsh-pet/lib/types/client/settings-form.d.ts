import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client';
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store';
export type FieldWrite = {
    kind: 'set';
    value: unknown;
} | {
    kind: 'clear';
};
export interface FieldSpec {
    field: string;
    entry: 'pick' | 'type';
    secret?: boolean;
    format: (value: unknown) => string;
    parse: (text: string) => FieldWrite | undefined;
}
export interface FieldState {
    text: string;
    overridden: boolean;
    invalid: boolean;
}
export interface CardShell {
    available: boolean;
    exposed: boolean;
    writable: boolean;
    dirty: boolean;
    invalid: boolean;
    saving: boolean;
    failed: boolean;
    failedReason?: string;
}
export interface CardActions {
    edit: (field: string, text: string) => void;
    resetField: (field: string) => void;
    save: () => void;
    discard: () => void;
}
export declare const TYPE_PAUSE_MS = 600;
export interface BatchedWrite {
    field: string;
    op: 'set' | 'unset';
    value?: unknown;
}
export interface NumberConstraints {
    integer?: boolean;
    min?: number;
}
export declare function numberField(field: string, constraints?: NumberConstraints): FieldSpec;
export declare function textField(field: string, entry?: FieldSpec['entry']): FieldSpec;
export declare function secretField(field: string): FieldSpec;
export declare function booleanField(field: string): FieldSpec;
export declare function choiceField(field: string, choices: readonly string[]): FieldSpec;
export declare class CardForm<T> {
    private readonly scope;
    private readonly specs;
    private readonly staged;
    private readonly listeners;
    private readonly disposeForm;
    private disposed;
    private typePause;
    private saving;
    private saveQueued;
    private failed;
    private failedReason;
    constructor(scope: ConfigForm<T>, specs: FieldSpec[]);
    dispose(): void;
    bind<S>(project: () => S): SnapshotStore<S>;
    shell(): CardShell;
    field(field: string): FieldState;
    actions(): CardActions;
    requestSave(): Promise<void>;
    save(): Promise<void>;
    private plan;
    private landedSet;
    private landedUnset;
    private stage;
    private applyNow;
    private specOf;
    private snapshotOf;
    private sectionValue;
    private baseValue;
    private userLayer;
    private stored;
    private publish;
}
//# sourceMappingURL=settings-form.d.ts.map