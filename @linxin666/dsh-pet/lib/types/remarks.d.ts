export type RemarkKind = 'pet' | 'petCooldown' | 'feed' | 'feedCooldown' | 'noTreats';
export declare const REMARK_KINDS: readonly RemarkKind[];
export type PetRemarks = Partial<Record<RemarkKind, string[]>>;
export type PetRemarksManifest = Partial<Record<RemarkKind, string | string[]>>;
export declare const REMARK_LINE_MAX = 120;
export declare const REMARK_LINES_MAX = 64;
export declare const BUILTIN_REMARKS: Readonly<Record<RemarkKind, readonly string[]>>;
export declare function builtinRemark(kind: RemarkKind): string;
export declare function normalizePetRemarks(raw: unknown, onWarning?: (message: string) => void): PetRemarks | undefined;
export declare class RemarkPicker {
    private readonly counters;
    private readonly pools;
    constructor(overrides?: PetRemarks, voiceOverrides?: PetRemarks);
    pool(kind: RemarkKind): readonly string[];
    pick(kind: RemarkKind): string;
    pickAt(kind: RemarkKind, count: number): string;
}
//# sourceMappingURL=remarks.d.ts.map