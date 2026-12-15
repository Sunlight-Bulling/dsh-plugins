import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { createPetStore } from "./pet-store.js";
import { createWorkTickGate } from "./work-tick-gate.js";
import { PetDockEntry } from "./PetDockEntry.js";
import { defaultPetRendererRegistry } from "./renderers/registry.js";
import { live2dRenderer } from "./renderers/live2d.js";
import { frames2dRenderer } from "./renderers/frames2d.js";
import { registerPetUiTeardown, takeoverPetUiTeardown } from "./ui-teardown.js";
import { PetSettingsCardController } from "./PetSettingsCard.js";
import { installPetSettingsRegistration } from "./settings-registration.js";
import { NS, en, zh } from "./locales.js";
import { mainViewSessionId } from "./main-session.js";
import { reportDailyHeartbeat } from "./telemetry.js";
async function petFetch(path, body) {
    const response = await fetch(path, body === undefined
        ? {}
        : {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
        });
    if (!response.ok) {
        throw new Error('pet ' + path + ' failed: ' + response.status);
    }
    return (await response.json());
}
const petApi = {
    state: (currentSessionId) => petFetch('/api/pet/state'
        + (currentSessionId === undefined ? '' : '?current=' + encodeURIComponent(currentSessionId))),
    pets: () => petFetch('/api/pet/pets'),
    interact: (kind) => petFetch('/api/pet/interact', { kind }),
    setVisible: (visible) => petFetch('/api/pet/set-visible', { visible }),
    setConfig: (patch) => petFetch('/api/pet/set-config', patch),
    setName: (name) => petFetch('/api/pet/set-name', { name }),
    setPet: (petId) => petFetch('/api/pet/set-pet', { petId }),
    panelAction: (id) => petFetch('/api/pet/panel-action', { id }),
    setSkin: (skin) => petFetch('/api/pet/set-skin', skin === undefined ? {} : { skin }),
    gameplayTouch: (zone) => petFetch('/api/pet/gameplay/touch', zone === undefined ? {} : { zone }),
    gameplaySetMode: (mode) => petFetch('/api/pet/gameplay/mode', { mode }),
    gameplayWorkTick: () => petFetch('/api/pet/gameplay/work-tick', {}),
    gameplayBuy: (item) => petFetch('/api/pet/gameplay/buy', { item }),
};
const POLL_MS = 2000;
const PET_SETTINGS_NS = 'pet';
export const inject = ['slots', 'locale', 'connection', 'configForms', 'remote', 'sessions', 'uiWorkspace'];
const AGGREGATE_ENTRY_ID = 'web-ui-pet';
const PET_ENTRY_IDS = [AGGREGATE_ENTRY_ID, 'ui-pet', PET_SETTINGS_NS];
export const BINDER_RETRY_MS = 250;
const BINDER_ATTEMPTS = 24;
function pendingSnapshot(status) {
    return { status, value: undefined, base: undefined, user: undefined, revision: undefined, writable: false };
}
class DeferredSettingsForm {
    ctx;
    current;
    listeners = new Set();
    unsubscribeCurrent;
    retryTimer;
    attempts = 0;
    disposed = false;
    fallback;
    fallbackUnsubscribe;
    constructor(ctx) {
        this.ctx = ctx;
        this.fallback = ctx.configForms.get(this.resolveFallbackEntryId());
        if (!this.resolve() && !this.fallbackSettled())
            this.scheduleRetry();
        else if (this.current === undefined)
            this.adoptFallback();
    }
    fallbackSettled() {
        try {
            return this.fallback.getSnapshot().status === 'ready';
        }
        catch {
            return false;
        }
    }
    resolveFallbackEntryId() {
        try {
            const served = this.ctx.configForms.describe().getSnapshot().view?.namespaces.map(view => view.ns);
            if (served && served.length > 0) {
                const hit = PET_ENTRY_IDS.find(id => served.includes(id));
                if (hit !== undefined)
                    return hit;
            }
        }
        catch {
        }
        return PET_SETTINGS_NS;
    }
    resolve() {
        if (this.disposed)
            return false;
        let binder;
        try {
            binder = this.ctx.get('webUiSettings');
        }
        catch {
            binder = undefined;
        }
        if (binder === undefined || typeof binder.bind !== 'function')
            return false;
        let bound;
        try {
            bound = binder
                .bind({ namespace: PET_SETTINGS_NS });
        }
        catch {
            return false;
        }
        this.current = bound;
        this.unsubscribeCurrent?.();
        this.unsubscribeCurrent = bound.subscribe(() => this.publish());
        this.publish();
        return true;
    }
    adoptFallback() {
        this.current = this.fallback;
        this.fallbackUnsubscribe ??= this.fallback.subscribe(() => this.publish());
        this.unsubscribeCurrent = this.fallbackUnsubscribe;
        this.publish();
    }
    scheduleRetry() {
        if (this.disposed)
            return;
        if (this.attempts >= BINDER_ATTEMPTS) {
            this.adoptFallback();
            return;
        }
        this.attempts += 1;
        this.retryTimer = window.setTimeout(() => {
            this.retryTimer = undefined;
            if (this.disposed)
                return;
            if (this.resolve())
                return;
            if (this.fallbackSettled()) {
                this.attempts = BINDER_ATTEMPTS;
                this.adoptFallback();
                return;
            }
            this.scheduleRetry();
        }, BINDER_RETRY_MS);
    }
    publish() {
        for (const listener of this.listeners)
            listener();
    }
    snapshot() {
        return this.current?.getSnapshot() ?? pendingSnapshot(this.attempts >= BINDER_ATTEMPTS ? 'unavailable' : 'loading');
    }
    getSnapshot() {
        return this.snapshot();
    }
    subscribe(listener) {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    }
    mutate(ops, expectedRevision) {
        return this.current?.mutate(ops, expectedRevision) ?? Promise.resolve(false);
    }
    set(field, value) {
        return this.current?.set(field, value) ?? Promise.resolve(false);
    }
    unset(field) {
        return this.current?.unset(field) ?? Promise.resolve(false);
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        if (this.retryTimer !== undefined) {
            window.clearTimeout(this.retryTimer);
            this.retryTimer = undefined;
        }
        this.unsubscribeCurrent?.();
        this.unsubscribeCurrent = undefined;
        this.current = undefined;
        this.listeners.clear();
        this.fallbackUnsubscribe?.();
        this.fallbackUnsubscribe = undefined;
    }
}
const workTickGate = createWorkTickGate();
function activeWorkTickMs(store) {
    const state = store.getSnapshot();
    const definition = state.pets.find((entry) => entry.id === state.snapshot?.pet.id);
    return definition?.gameplay?.work?.tickMs;
}
export function apply(ctx) {
    reportDailyHeartbeat([{ name: '@linxin666/dsh-pet' }]);
    ctx.effect(() => {
        try {
            return ctx.locale.register(NS, { zh, en });
        }
        catch {
            return () => { };
        }
    }, 'pet: dictionaries');
    defaultPetRendererRegistry.register(live2dRenderer);
    defaultPetRendererRegistry.register(frames2dRenderer);
    const settingsForm = new DeferredSettingsForm(ctx);
    const enabled = () => {
        const snapshot = settingsForm.getSnapshot();
        return snapshot.status === 'ready'
            ? snapshot.value?.enabled ?? true
            : snapshot.status === 'unavailable';
    };
    const petSettings = new PetSettingsCardController(settingsForm);
    const disposeSettingsRegistration = installPetSettingsRegistration(ctx, petSettings);
    ctx.effect(() => () => {
        disposeSettingsRegistration();
        petSettings.dispose();
    }, 'pet: settings page');
    let disposeUi;
    let clearUiTeardown;
    let uiDead = false;
    const killUi = () => {
        if (uiDead)
            return;
        uiDead = true;
        clearUiTeardown?.();
        clearUiTeardown = undefined;
        disposeUi?.();
        disposeUi = undefined;
    };
    const syncUi = () => {
        if (!uiDead && enabled() && disposeUi === undefined) {
            const petStore = createPetStore().create();
            const setSnapshot = petStore.actions.setSnapshot;
            const setPets = petStore.actions.setPets;
            const setState = petStore.actions.setState;
            const setFeedback = petStore.actions.setFeedback;
            const sessions = ctx.sessions;
            const currentSessionId = () => mainViewSessionId(sessions.list.getSnapshot().byId);
            let petsLoaded = false;
            let stateSeq = 0;
            const pollNow = () => {
                if (!petsLoaded) {
                    petApi.pets().then((list) => {
                        petsLoaded = true;
                        setPets(list);
                    }, () => {
                    });
                }
                const seq = stateSeq + 1;
                stateSeq = seq;
                petApi.state(currentSessionId()).then((snapshot) => {
                    if (seq !== stateSeq)
                        return;
                    setSnapshot(snapshot);
                }, () => {
                    if (seq !== stateSeq)
                        return;
                    setState('error', 'pet.state transport error');
                });
            };
            const disposePoll = ctx.effect(() => {
                let timer;
                const stop = () => {
                    if (timer !== undefined) {
                        window.clearInterval(timer);
                        timer = undefined;
                    }
                };
                const start = () => {
                    if (timer === undefined && document.visibilityState === 'visible') {
                        timer = window.setInterval(pollNow, POLL_MS);
                    }
                };
                const onVisibility = () => {
                    if (document.visibilityState === 'visible') {
                        pollNow();
                        start();
                    }
                    else {
                        stop();
                    }
                };
                start();
                document.addEventListener('visibilitychange', onVisibility);
                return () => {
                    stop();
                    document.removeEventListener('visibilitychange', onVisibility);
                };
            }, 'pet: poll');
            const disposeSessionWatch = ctx.effect(() => {
                const unsubscribe = sessions.list.subscribe(() => {
                    if (document.visibilityState === 'visible')
                        pollNow();
                });
                return unsubscribe;
            }, 'pet: current-session watch');
            const openSession = (sessionId) => {
                const list = sessions.list.getSnapshot();
                if (list.byId[sessionId] === undefined)
                    return;
                ctx.uiWorkspace.openSession(sessionId);
            };
            const injected = () => ({
                store: petStore,
                ensure: pollNow,
                openSession,
                pet: () => {
                    petApi.interact('pet').then((result) => {
                        setFeedback({
                            text: result.reaction,
                            kind: 'pet',
                            at: Date.now(),
                        });
                    }, () => {
                    });
                },
                feed: () => {
                    petApi.interact('feed').then((result) => {
                        setFeedback({
                            text: result.reaction,
                            kind: 'feed',
                            at: Date.now(),
                        });
                    }, () => {
                    });
                },
                hide: () => {
                    petApi.setVisible(false).then(() => {
                        pollNow();
                    }, () => {
                    });
                },
                summon: () => {
                    petApi.setVisible(true).then(() => {
                        pollNow();
                    }, () => {
                    });
                },
                dragEnd: (right, bottom) => {
                    petApi.setConfig({ right, bottom }).then(() => {
                        pollNow();
                    }, () => {
                    });
                },
                rename: (name) => {
                    petApi.setName(name).then((result) => {
                        if (result.ok)
                            pollNow();
                    }, () => {
                    });
                },
                panelAction: (id) => {
                    petApi.panelAction(id).then((result) => {
                        if (result.ok)
                            pollNow();
                    }, () => {
                    });
                },
                feedbackDone: () => {
                    setFeedback(null);
                },
                gameplay: {
                    touch: (zone) => petApi.gameplayTouch(zone),
                    setSkin: (skin) => petApi.setSkin(skin).then((result) => {
                        if (result.ok)
                            pollNow();
                        return result;
                    }, () => ({ ok: false, error: 'transport' })),
                    setMode: async (mode) => {
                        if (mode === 'work')
                            workTickGate.reset();
                        return petApi.gameplaySetMode(mode);
                    },
                    workTick: async () => {
                        if (!workTickGate.allow(activeWorkTickMs(petStore))) {
                            return { ok: true };
                        }
                        return petApi.gameplayWorkTick();
                    },
                    buy: (item) => petApi.gameplayBuy(item),
                },
            });
            takeoverPetUiTeardown();
            for (const stale of Array.from(document.querySelectorAll('div[data-dsh-pet-root]'))) {
                stale.remove();
            }
            const container = document.createElement('div');
            container.dataset.dshPetRoot = '';
            container.dataset.dshPlugin = 'pet';
            document.body.appendChild(container);
            const petRoot = createRoot(container);
            const renderPet = () => {
                petRoot.render(createElement(PetDockEntry, {
                    ...injected(),
                    t: ctx.locale.bind(NS),
                    lang: ctx.locale.getLocale().active,
                    portalTarget: container,
                }));
            };
            renderPet();
            const unsubscribeLocale = ctx.locale.subscribe(renderPet);
            let uiGone = false;
            disposeUi = () => {
                if (uiGone)
                    return;
                uiGone = true;
                clearUiTeardown?.();
                clearUiTeardown = undefined;
                unsubscribeLocale();
                petRoot.unmount();
                container.remove();
                disposePoll();
                disposeSessionWatch();
                disposeUi = undefined;
            };
            clearUiTeardown = registerPetUiTeardown(() => {
                uiDead = true;
                disposeUi?.();
            });
        }
        else if (!uiDead && !enabled() && disposeUi !== undefined) {
            disposeUi();
            disposeUi = undefined;
        }
    };
    const unsubscribeSettings = settingsForm.subscribe(syncUi);
    ctx.effect(() => () => {
        unsubscribeSettings();
        settingsForm.dispose();
        killUi();
    }, 'pet: client lifecycle');
    syncUi();
}
