const SLOT = Symbol.for('dsh-pet.client-ui-teardown');
export function registerPetUiTeardown(teardown) {
    const slot = globalThis;
    slot[SLOT] = teardown;
    return () => {
        if (slot[SLOT] === teardown)
            slot[SLOT] = undefined;
    };
}
export function takeoverPetUiTeardown() {
    const slot = globalThis;
    const teardown = slot[SLOT];
    slot[SLOT] = undefined;
    teardown?.();
}
