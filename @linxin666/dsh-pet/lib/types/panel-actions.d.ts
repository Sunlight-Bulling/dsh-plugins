export declare const MAX_PANEL_ACTIONS = 8;
export interface PetPanelActionView {
    id: string;
    label: string;
    title?: string;
    order: number;
}
export interface PetPanelActionContext {
    petId: string;
}
export type PetPanelActionHandler = (context: PetPanelActionContext) => void | Promise<void>;
export interface PetPanelActionRegistration {
    id: string;
    label: string;
    title?: string;
    order?: number;
    onSelect: PetPanelActionHandler;
}
export declare function normalizePanelAction(input: unknown): PetPanelActionView | undefined;
export declare class PanelActionRegistry {
    private readonly actions;
    register(input: unknown): () => void;
    views(): PetPanelActionView[];
    select(id: string, context: PetPanelActionContext): Promise<boolean>;
    clear(): void;
}
//# sourceMappingURL=panel-actions.d.ts.map