export interface DragStream {
    get(): boolean;
    subscribe(listener: (dragging: boolean) => void): () => void;
    push(dragging: boolean): void;
}
export declare function createDragStream(): DragStream;
//# sourceMappingURL=drag-stream.d.ts.map