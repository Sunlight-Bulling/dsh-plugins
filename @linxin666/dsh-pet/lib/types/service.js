import { Service } from '@deepseek-ai/cordis';
import { announcementFresh, MAX_ANNOUNCEMENTS, parseAnnouncement } from "./announce.js";
import { emptyProjectionRuntime, isActivityPhase, projectAssistantStreamFrame, projectOfficialEvent, } from "./event-projection.js";
import { PetLedger } from "./ledger.js";
import { PanelActionRegistry } from "./panel-actions.js";
import { DEFAULT_PET_NAME, DISPLAY_INSET_MAX, DISPLAY_SIZE_MAX, BUBBLE_SCALE_MAX, BUBBLE_SCALE_MIN, DISPLAY_SIZE_MIN, PET_NAME_MAX_LENGTH, loadPetPersist, petHomeDir, savePetPersist, } from "./persist.js";
import { DEFAULT_DECORATION_ID, decorationView, loadPetRegistry, petEntryView, petPackageRoot, } from "./registry.js";
import { WHISPER_TTL_MS } from "./chatter.js";
import { mergeVoicePacks } from "./voice-pack.js";
import { defaultPetStateConfig, PetStateMachine, } from "./state.js";
import { applyGameplayEffects, drawLotteryTier, initialGameplayState, isDeclaredMode, rollTouchBranch, rollWorkOutcome, settleGameplay, } from "./gameplay.js";
const GAMEPLAY_TREATS_CURRENCY = 'treats';
export const STATUS_BUBBLE_MODES = ['auto', 'off'];
export const DEFAULT_STATUS_BUBBLE_MODE = 'auto';
export function statusBubbleMode(value) {
    return value === 'off' ? 'off' : DEFAULT_STATUS_BUBBLE_MODE;
}
export const PET_SETTINGS_NAMESPACE = 'pet';
export const MAX_SESSION_BUBBLES = 12;
export class PetService extends Service {
    static inject = [];
    machine;
    stateConfig;
    ledger;
    registry;
    persistDir;
    enabled;
    decorationEnabled;
    statusBubbles;
    announcements = new Map();
    disposeActivity;
    displaySession;
    voiceCache;
    sessionActivity = new Map();
    panelActions = new PanelActionRegistry();
    officialEventSessions = new WeakSet();
    settingsNamespaceProvider = undefined;
    constructor(ctx, config = {}) {
        super(ctx, 'pet');
        this.persistDir = config.persistDir ?? petHomeDir();
        this.registry = config.registry
            ?? loadPetRegistry({
                packageRoot: petPackageRoot(import.meta.url),
                ...(config.pets === undefined ? {} : { extra: config.pets }),
            });
        if (this.registry.entries.length === 0) {
            throw new Error('[dsh-pet] no valid pet manifests found; nothing to render');
        }
        let persist = loadPetPersist(this.persistDir);
        if (this.registry.byId(persist.petId) === undefined) {
            persist = { ...persist, petId: this.registry.defaultEntry().id };
        }
        const selected = this.registry.byId(persist.petId) ?? this.registry.defaultEntry();
        const ledgerConfig = {
            affinity: config.affinity,
            treats: config.treats,
            ...this.voiceLayers(selected),
        };
        this.ledger = new PetLedger(persist, ledgerConfig);
        this.stateConfig = { ...defaultPetStateConfig, ...(config.state ?? {}) };
        this.machine = new PetStateMachine(this.stateConfig);
        this.enabled = config.enabled ?? true;
        this.decorationEnabled = config.decorationEnabled ?? true;
        this.statusBubbles = statusBubbleMode(config.statusBubbles);
        this.syncActivity();
    }
    voicePools() {
        return () => {
            const entry = this.activeEntry();
            if (this.voiceCache !== undefined && this.voiceCache.petId === entry.id) {
                return this.voiceCache.overrides;
            }
            const overrides = mergeVoicePacks(this.registry.globalVoice, entry.voice)?.overrides ?? {};
            this.voiceCache = { petId: entry.id, overrides };
            return overrides;
        };
    }
    isEnabled() {
        return this.enabled;
    }
    voiceLayers(entry) {
        const voice = mergeVoicePacks(this.registry.globalVoice, entry.voice);
        return {
            remarks: entry.remarks,
            voiceRemarks: voice?.remarks,
            rankLadder: voice?.panel?.ranks,
        };
    }
    applyVoiceLayers(entry) {
        const layers = this.voiceLayers(entry);
        this.ledger.setRemarks(layers.remarks, layers.voiceRemarks);
        this.ledger.setRankLadder(layers.rankLadder);
    }
    async state(currentSessionId) {
        return this.view(currentSessionId);
    }
    announce(input) {
        const parsed = parseAnnouncement(input, Date.now());
        if (parsed === undefined)
            return { ok: false };
        const now = Date.now();
        for (const [source, entry] of this.announcements) {
            if (!announcementFresh(entry, now))
                this.announcements.delete(source);
        }
        if (!this.announcements.has(parsed.source) && this.announcements.size >= MAX_ANNOUNCEMENTS) {
            let oldest = '';
            let oldestAt = Number.POSITIVE_INFINITY;
            for (const [source, entry] of this.announcements) {
                if (entry.at < oldestAt) {
                    oldest = source;
                    oldestAt = entry.at;
                }
            }
            if (oldest !== '')
                this.announcements.delete(oldest);
        }
        this.announcements.set(parsed.source, parsed);
        return { ok: true };
    }
    freshAnnouncements() {
        const now = Date.now();
        return [...this.announcements.values()].filter(entry => announcementFresh(entry, now));
    }
    registerPanelAction(action) {
        return this.panelActions.register(action);
    }
    async selectPanelAction(id) {
        try {
            const selected = await this.panelActions.select(id, { petId: this.selectedPetId() });
            return selected ? { ok: true } : { ok: false, error: 'unknown-panel-action' };
        }
        catch {
            return { ok: false, error: 'panel-action-failed' };
        }
    }
    display() {
        return { ...this.ledger.snapshot.display };
    }
    async pets() {
        return this.registry.entries.map(entry => petEntryView(entry, this.registry.globalVoice));
    }
    registrySnapshot() {
        return this.registry;
    }
    async diagnostics() {
        return { diagnostics: this.registry.diagnostics };
    }
    activeDecoration() {
        if (!this.decorationEnabled)
            return undefined;
        const entry = this.registry.decorationById?.(DEFAULT_DECORATION_ID);
        return entry === undefined ? undefined : decorationView(entry);
    }
    activeEntry() {
        return this.registry.byId(this.selectedPetId()) ?? this.registry.defaultEntry();
    }
    selectedPetId() {
        return this.ledger.snapshot.petId;
    }
    petName(petId = this.selectedPetId()) {
        const stored = this.ledger.snapshot.names[petId];
        if (stored !== undefined && stored.trim() !== '')
            return stored;
        return this.registry.byId(petId)?.displayName ?? DEFAULT_PET_NAME;
    }
    async setPetId(petId) {
        const entry = this.registry.byId(petId);
        if (entry === undefined)
            return { ok: false, error: 'unknown-pet' };
        this.ledger.setPetId(entry.id);
        this.applyVoiceLayers(entry);
        this.flush();
        this.syncSettingsFromPet();
        return { ok: true, petId: entry.id };
    }
    setEnabled(enabled) {
        this.enabled = enabled;
        this.syncActivity();
        if (!enabled)
            this.resetActivity();
    }
    syncActivity() {
        if (this.disposeActivity !== undefined) {
            this.disposeActivity();
            this.disposeActivity = undefined;
        }
        if (!this.enabled)
            return;
        this.disposeActivity = (() => {
            const disposers = [
                this.ctx.on('session/event', (session, event) => {
                    const runtime = this.activityOf(session).runtime;
                    if (event.type === 'activity/status') {
                        const payload = (event.data ?? {});
                        if (typeof payload.phase !== 'string' || !isActivityPhase(payload.phase))
                            return;
                        this.applyActivity(session, {
                            phase: payload.phase,
                            ...(typeof payload.line === 'string' ? { line: payload.line } : {}),
                            ...(typeof payload.phrase === 'string' ? { phrase: payload.phrase } : {}),
                        });
                        if (payload.phase === 'done' && !runtime.officialEventsSeen) {
                            this.rewardLegacyTurn();
                        }
                        return;
                    }
                    const transition = projectOfficialEvent(event, runtime);
                    if (transition === undefined)
                        return;
                    runtime.officialEventsSeen = true;
                    this.officialEventSessions.add(session);
                    this.applyActivity(session, transition.input, transition.whisper);
                    if (transition.completedTurn !== undefined) {
                        this.rewardTurn(String(session.id), transition.completedTurn);
                    }
                }),
                this.ctx.on('agent/assistant-stream', ({ agent, frame }) => {
                    const session = agent.session;
                    const runtime = this.activityOf(session).runtime;
                    const transition = projectAssistantStreamFrame(frame, runtime);
                    if (transition === undefined)
                        return;
                    runtime.officialEventsSeen = true;
                    this.officialEventSessions.add(session);
                    this.applyActivity(session, transition.input, transition.whisper);
                }),
                this.ctx.on('session/disposed', (session) => {
                    this.ledger.forgetSession(String(session.id));
                    this.officialEventSessions.delete(session);
                    this.sessionActivity.delete(session);
                    if (session !== this.displaySession)
                        return;
                    this.displaySession = undefined;
                    const remaining = [...this.sessionActivity.entries()].at(-1);
                    if (remaining !== undefined) {
                        const [nextSession, activity] = remaining;
                        this.displaySession = nextSession;
                        if (activity.lastInput !== undefined)
                            this.machine.onActivityStatus(activity.lastInput);
                        this.machine.onSessionActive();
                    }
                    else {
                        this.machine.onSessionDisposed();
                    }
                }),
            ];
            return () => { for (const dispose of disposers)
                dispose(); };
        })();
    }
    resetActivity() {
        this.displaySession = undefined;
        this.sessionActivity.clear();
        this.machine.onSessionDisposed();
    }
    activityOf(session) {
        let activity = this.sessionActivity.get(session);
        if (activity === undefined) {
            const runtime = emptyProjectionRuntime(this.voicePools());
            runtime.officialEventsSeen = this.officialEventSessions.has(session);
            activity = {
                runtime,
                machine: new PetStateMachine(this.stateConfig),
            };
            this.sessionActivity.set(session, activity);
        }
        return activity;
    }
    applyActivity(session, input, whisper) {
        const activity = this.activityOf(session);
        activity.lastInput = input;
        if (whisper !== undefined)
            activity.whisper = { text: whisper, at: Date.now() };
        activity.machine.onActivityStatus(input);
        activity.machine.onSessionActive();
        this.sessionActivity.delete(session);
        this.sessionActivity.set(session, activity);
        while (this.sessionActivity.size > MAX_SESSION_BUBBLES) {
            const oldest = this.sessionActivity.keys().next().value;
            if (oldest === undefined)
                break;
            this.sessionActivity.delete(oldest);
        }
        this.displaySession = session;
        this.machine.onActivityStatus(input);
        this.machine.onSessionActive();
    }
    async interact(kind) {
        const nowMs = Date.now();
        const result = this.ledger.interact(kind, nowMs);
        if (this.ledger.takeDirty())
            this.flush();
        return result;
    }
    gameplayDef() {
        return this.activeEntry().gameplay;
    }
    gameplayState(def, now) {
        const petId = this.selectedPetId();
        const stored = this.ledger.snapshot.gameplay[petId];
        return {
            petId,
            state: stored === undefined
                ? initialGameplayState(def, now)
                : { ...stored, stats: { ...stored.stats }, currencies: { ...stored.currencies } },
        };
    }
    gameplayViewOf(state) {
        const stats = {};
        for (const [name, value] of Object.entries(state.stats))
            stats[name] = Math.round(value);
        const def = this.gameplayDef();
        const mode = state.mode !== null && def !== undefined && !isDeclaredMode(def, state.mode) ? null : state.mode;
        return { stats, mode };
    }
    drainGameplayTreats(state) {
        const pending = Math.floor(state.currencies[GAMEPLAY_TREATS_CURRENCY] ?? 0);
        delete state.currencies[GAMEPLAY_TREATS_CURRENCY];
        if (pending > 0)
            this.ledger.grantTreats(pending);
    }
    commitGameplay(petId, state) {
        this.ledger.setGameplay(petId, state);
        if (this.ledger.takeDirty())
            this.flush();
    }
    async gameplayTouch(zone) {
        const def = this.gameplayDef();
        if (def === undefined)
            return { ok: false, error: 'no-gameplay' };
        const now = Date.now();
        const { petId, state } = this.gameplayState(def, now);
        settleGameplay(state, def, now, { sessionActive: this.machine.render().sessionActive });
        if (zone === undefined) {
            const boost = def.touch?.clickBoost;
            if (boost === undefined)
                return { ok: false, error: 'no-touch' };
            const amount = boost.min + Math.floor(Math.random() * (boost.max - boost.min + 1));
            if (amount > 0)
                applyGameplayEffects(state, def, [{ stat: boost.stat, amount }]);
            this.drainGameplayTreats(state);
            this.commitGameplay(petId, state);
            return { ok: true, hit: false, view: this.gameplayViewOf(state) };
        }
        const target = def.touch?.zones.find(entry => entry.name === zone);
        if (target === undefined)
            return { ok: false, error: 'unknown-zone' };
        const branch = rollTouchBranch(target, Math.random);
        if (branch === undefined) {
            this.drainGameplayTreats(state);
            this.commitGameplay(petId, state);
            return { ok: true, hit: false, view: this.gameplayViewOf(state) };
        }
        if (branch.effects !== undefined)
            applyGameplayEffects(state, def, branch.effects);
        const phrase = branch.phrases !== undefined && branch.phrases.length > 0
            ? branch.phrases[Math.floor(Math.random() * branch.phrases.length)]
            : undefined;
        this.drainGameplayTreats(state);
        this.commitGameplay(petId, state);
        return {
            ok: true,
            hit: true,
            ...(branch.state === undefined ? {} : { state: branch.state }),
            ...(branch.stateMs === undefined ? {} : { stateMs: branch.stateMs }),
            ...(phrase === undefined ? {} : { phrase }),
            view: this.gameplayViewOf(state),
        };
    }
    async gameplaySetMode(mode) {
        const def = this.gameplayDef();
        if (def === undefined)
            return { ok: false, error: 'no-gameplay' };
        if (mode === 'work' && def.work === undefined)
            return { ok: false, error: 'no-work' };
        if (mode === 'sleep' && def.sleep === undefined)
            return { ok: false, error: 'no-sleep' };
        if (mode !== null && !isDeclaredMode(def, mode))
            return { ok: false, error: 'unknown-mode' };
        const now = Date.now();
        const { petId, state } = this.gameplayState(def, now);
        settleGameplay(state, def, now, { sessionActive: this.machine.render().sessionActive });
        if (state.mode !== mode)
            state.restoreCarryMs = 0;
        state.mode = mode;
        this.drainGameplayTreats(state);
        this.commitGameplay(petId, state);
        return { ok: true, view: this.gameplayViewOf(state) };
    }
    async gameplayWorkTick() {
        const def = this.gameplayDef();
        if (def?.work === undefined)
            return { ok: false, error: 'no-work' };
        const now = Date.now();
        const { petId, state } = this.gameplayState(def, now);
        if (state.mode !== 'work')
            return { ok: false, error: 'not-working' };
        settleGameplay(state, def, now, { sessionActive: this.machine.render().sessionActive });
        const outcome = rollWorkOutcome(def.work, Math.random);
        const effects = outcome === 'success' ? def.work.success?.effects : def.work.fail?.effects;
        if (effects !== undefined)
            applyGameplayEffects(state, def, effects);
        this.drainGameplayTreats(state);
        this.commitGameplay(petId, state);
        return { ok: true, outcome, view: this.gameplayViewOf(state) };
    }
    async gameplayBuy(itemId) {
        const def = this.gameplayDef();
        if (def === undefined)
            return { ok: false, error: 'no-gameplay' };
        const item = def.shop?.items.find(entry => entry.id === itemId);
        if (item === undefined)
            return { ok: false, error: 'unknown-item' };
        const now = Date.now();
        const { petId, state } = this.gameplayState(def, now);
        settleGameplay(state, def, now, { sessionActive: this.machine.render().sessionActive });
        const treats = item.currency === GAMEPLAY_TREATS_CURRENCY;
        const balance = treats ? this.ledger.snapshot.treats.treats : (state.currencies[item.currency] ?? 0);
        if (balance < item.price) {
            return { ok: false, error: 'insufficient-funds', view: this.gameplayViewOf(state) };
        }
        if (treats)
            this.ledger.spendTreats(item.price);
        else
            state.currencies[item.currency] = balance - item.price;
        if (item.effects !== undefined)
            applyGameplayEffects(state, def, item.effects);
        let prize;
        if (item.lottery !== undefined) {
            if (item.lottery.effects !== undefined)
                applyGameplayEffects(state, def, item.lottery.effects);
            const tier = drawLotteryTier(item.lottery, Math.random);
            const prizeCurrency = tier.currency ?? item.lottery.currency ?? item.currency;
            if (prizeCurrency === GAMEPLAY_TREATS_CURRENCY)
                this.ledger.grantTreats(tier.prize);
            else
                state.currencies[prizeCurrency] = (state.currencies[prizeCurrency] ?? 0) + tier.prize;
            prize = { amount: tier.prize, currency: prizeCurrency };
        }
        this.drainGameplayTreats(state);
        this.commitGameplay(petId, state);
        return { ok: true, ...(prize === undefined ? {} : { prize }), view: this.gameplayViewOf(state) };
    }
    async setVisible(visible) {
        this.ledger.setDisplay({ ...this.ledger.snapshot.display, visible });
        this.flush();
        this.syncSettingsFromPet();
        return { ok: true, display: this.ledger.snapshot.display };
    }
    persistedSkin(entry) {
        const stored = this.ledger.petSkin(entry.id);
        if (stored === undefined)
            return undefined;
        return entry.frames2d?.skins?.some(skin => skin.id === stored) === true ? stored : undefined;
    }
    async setSkin(skin) {
        const entry = this.activeEntry();
        const declared = entry.frames2d?.skins ?? [];
        if (skin === undefined) {
            this.ledger.setPetSkin(entry.id, undefined);
            this.flush();
            return { ok: true };
        }
        if (!declared.some(candidate => candidate.id === skin))
            return { ok: false, error: 'unknown-skin' };
        this.ledger.setPetSkin(entry.id, skin);
        this.flush();
        return { ok: true, skin };
    }
    async setConfig(patch) {
        const next = { ...this.ledger.snapshot.display, ...patch };
        next.size = Math.round(Math.min(DISPLAY_SIZE_MAX, Math.max(DISPLAY_SIZE_MIN, next.size)));
        next.right = Math.round(Math.min(DISPLAY_INSET_MAX, Math.max(0, next.right)));
        next.bottom = Math.round(Math.min(DISPLAY_INSET_MAX, Math.max(0, next.bottom)));
        next.bubbleScale = Math.min(BUBBLE_SCALE_MAX, Math.max(BUBBLE_SCALE_MIN, next.bubbleScale));
        this.ledger.setDisplay(next);
        this.flush();
        this.syncSettingsFromPet();
        return { ok: true, display: this.ledger.snapshot.display };
    }
    async setName(name) {
        const trimmed = name.trim();
        if (trimmed === '')
            return { ok: false, error: 'name-empty' };
        if (trimmed.length > PET_NAME_MAX_LENGTH)
            return { ok: false, error: 'name-too-long' };
        this.ledger.setPetName(this.selectedPetId(), trimmed);
        this.flush();
        return { ok: true, name: trimmed };
    }
    applySettingsSection(section) {
        this.decorationEnabled = section.decorationEnabled ?? true;
        this.statusBubbles = statusBubbleMode(section.statusBubbles);
        const selected = typeof section.petId === 'string' ? this.registry.byId(section.petId) : undefined;
        if (selected !== undefined) {
            this.ledger.setPetId(selected.id);
            this.applyVoiceLayers(selected);
        }
        else if (section.petId !== undefined) {
            this.syncSettingsFromPet();
        }
        const next = { ...this.ledger.snapshot.display };
        next.visible = section.visible;
        next.size = Math.round(Math.min(DISPLAY_SIZE_MAX, Math.max(DISPLAY_SIZE_MIN, section.size)));
        next.right = Math.round(Math.min(DISPLAY_INSET_MAX, Math.max(0, section.right)));
        next.bottom = Math.round(Math.min(DISPLAY_INSET_MAX, Math.max(0, section.bottom)));
        next.bubbleScale = Math.min(BUBBLE_SCALE_MAX, Math.max(BUBBLE_SCALE_MIN, section.bubbleScale ?? next.bubbleScale));
        this.ledger.setDisplay(next);
        this.flush();
    }
    syncSettingsFromPet() {
        const settings = this.ctx.get('settings', false);
        if (settings === undefined)
            return;
        const ns = this.settingsNamespaceProvider?.() ?? PET_SETTINGS_NAMESPACE;
        const snapshot = this.ledger.snapshot;
        void settings.update(ns, {
            visible: snapshot.display.visible,
            size: snapshot.display.size,
            right: snapshot.display.right,
            bottom: snapshot.display.bottom,
            petId: snapshot.petId,
        }).catch(() => {
        });
    }
    rewardTurn(sessionId, turn) {
        if (this.ledger.rewardTurn(sessionId, turn, Date.now()))
            this.flush();
    }
    rewardLegacyTurn() {
        if (this.ledger.rewardLegacyTurn(Date.now()))
            this.flush();
    }
    view(currentSessionId) {
        const snapshot = this.machine.render();
        const entry = this.activeEntry();
        const sessions = [];
        for (const [session, activity] of [...this.sessionActivity.entries()].reverse()) {
            if (sessions.length >= MAX_SESSION_BUBBLES)
                break;
            if (session.header?.origin === 'subagent')
                continue;
            const perSession = activity.machine.render();
            if (perSession.bubble === undefined)
                continue;
            const whisper = activity.whisper;
            const freshWhisper = whisper !== undefined && Date.now() - whisper.at < WHISPER_TTL_MS
                ? whisper.text
                : undefined;
            sessions.push({
                sessionId: String(session.id),
                animation: perSession.animation,
                bubble: perSession.bubble,
                phase: perSession.phase,
                ...(freshWhisper === undefined ? {} : { whisper: freshWhisper }),
            });
        }
        if (currentSessionId !== undefined) {
            const index = sessions.findIndex(session => session.sessionId === currentSessionId);
            if (index > 0)
                sessions.unshift(sessions.splice(index, 1)[0]);
        }
        const decoration = this.activeDecoration();
        const gameplayDef = this.gameplayDef();
        let gameplay;
        if (gameplayDef !== undefined) {
            const { state } = this.gameplayState(gameplayDef, Date.now());
            settleGameplay(state, gameplayDef, Date.now(), { sessionActive: snapshot.sessionActive });
            gameplay = this.gameplayViewOf(state);
        }
        const announcements = this.freshAnnouncements();
        const announcement = announcements.reduce((freshest, entry) => freshest === undefined || entry.at > freshest.at ? entry : freshest, undefined);
        const skin = this.persistedSkin(entry);
        const panelActions = this.panelActions.views();
        return {
            animation: snapshot.animation,
            ...(snapshot.bubble === undefined ? {} : { bubble: snapshot.bubble }),
            phase: snapshot.phase,
            sessionActive: snapshot.sessionActive,
            sessions,
            ...(decoration === undefined ? {} : { decoration }),
            ...(announcement === undefined ? {} : { announcement }),
            ...(announcements.length === 0 ? {} : { announcements }),
            statusBubbles: this.statusBubbles,
            ...(panelActions.length === 0 ? {} : { panelActions }),
            affinity: this.ledger.affinityView(Date.now()),
            display: { ...this.ledger.snapshot.display, visible: this.isEnabled() && this.ledger.snapshot.display.visible },
            pet: {
                id: entry.id,
                displayName: entry.displayName,
                description: entry.description,
            },
            name: this.petName(),
            ...(skin === undefined ? {} : { skin }),
            treats: {
                stocked: this.ledger.snapshot.treats.treats,
                max: this.ledger.treatMax,
            },
            ...(gameplay === undefined ? {} : { gameplay }),
        };
    }
    flush() {
        try {
            savePetPersist(this.ledger.snapshot, this.persistDir);
        }
        catch {
        }
    }
}
