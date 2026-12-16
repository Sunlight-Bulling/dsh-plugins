export interface WebExtensionPageService {
    readonly sectionId: string;
    registerPage(page: WebExtensionPageSeat): () => void;
}
export interface WebExtensionPageSeat {
    key: string;
    order: number;
    locale: string;
    label(): string;
    inject(): object;
    component: unknown;
    children?: Record<string, {
        kind: 'keyed' | 'list';
        scope: 'root';
    }>;
}
export interface WebExtensionPageSlots {
    register(options: never, component: never): unknown;
    spec?(key: string): unknown;
    entries?(key: string): readonly {
        component?: unknown;
        options: Record<string, unknown>;
    }[];
}
export interface WebExtensionPageContext {
    slots: WebExtensionPageSlots;
    get?(name: string): unknown;
    on?(event: never, listener: never): unknown;
}
export declare function installWebExtensionPage(ctx: WebExtensionPageContext, page: WebExtensionPageSeat): () => void;
//# sourceMappingURL=web-extension-page.d.ts.map