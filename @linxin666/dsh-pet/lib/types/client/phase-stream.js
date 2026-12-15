export function createPhaseStream(initial = 'idle') {
    let current = initial;
    const listeners = new Set();
    return {
        get: () => current,
        subscribe(listener) {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
        push(phase) {
            if (phase === current)
                return;
            current = phase;
            for (const listener of [...listeners])
                listener(phase);
        },
    };
}
