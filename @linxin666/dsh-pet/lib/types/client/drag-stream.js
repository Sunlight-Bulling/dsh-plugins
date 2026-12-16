export function createDragStream() {
    let current = false;
    const listeners = new Set();
    return {
        get: () => current,
        subscribe(listener) {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
        push(dragging) {
            if (dragging === current)
                return;
            current = dragging;
            for (const listener of [...listeners])
                listener(dragging);
        },
    };
}
