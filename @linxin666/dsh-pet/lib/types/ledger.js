import { applyInteraction, affinityViewOf, applyTurnReward, defaultAffinityConfig, } from "./affinity.js";
import { consumeTreat, defaultTreatConfig, settleTreatGrants, } from "./treats.js";
import { RemarkPicker } from "./remarks.js";
export class PetLedger {
    affinityConfig;
    treatConfig;
    picker;
    rankLadder;
    current;
    rewardedTurns = new Map();
    lastLegacyTurnRewardAt = 0;
    dirty = false;
    constructor(persist, config = {}) {
        this.affinityConfig = { ...defaultAffinityConfig, ...(config.affinity ?? {}) };
        this.treatConfig = { ...defaultTreatConfig, ...(config.treats ?? {}) };
        this.picker = new RemarkPicker(config.remarks, config.voiceRemarks);
        this.rankLadder = config.rankLadder;
        this.current = persist;
    }
    get affinity() {
        return this.affinityConfig;
    }
    get snapshot() {
        return this.current;
    }
    get treatMax() {
        return this.treatConfig.maxTreats;
    }
    takeDirty() {
        const was = this.dirty;
        this.dirty = false;
        return was;
    }
    forgetSession(sessionId) {
        this.rewardedTurns.delete(sessionId);
    }
    setDisplay(display) {
        this.current = { ...this.current, display };
        this.dirty = true;
    }
    setPetId(petId) {
        if (this.current.petId === petId)
            return;
        this.current = { ...this.current, petId };
        this.dirty = true;
    }
    setGameplay(petId, gameplay) {
        this.current = { ...this.current, gameplay: { ...this.current.gameplay, [petId]: gameplay } };
        this.dirty = true;
    }
    setPetName(petId, name) {
        this.current = { ...this.current, names: { ...this.current.names, [petId]: name } };
        this.dirty = true;
    }
    setPetSkin(petId, skinId) {
        const skins = this.current.skins;
        if (skinId === undefined) {
            if (skins[petId] === undefined)
                return;
            const next = { ...skins };
            delete next[petId];
            this.current = { ...this.current, skins: next };
        }
        else {
            if (skins[petId] === skinId)
                return;
            this.current = { ...this.current, skins: { ...skins, [petId]: skinId } };
        }
        this.dirty = true;
    }
    petSkin(petId) {
        return this.current.skins[petId];
    }
    setRemarks(remarks, voiceRemarks) {
        this.picker = new RemarkPicker(remarks, voiceRemarks);
    }
    setRankLadder(ladder) {
        this.rankLadder = ladder;
    }
    settleTreats(nowMs) {
        const settlement = settleTreatGrants(this.current.treats, this.current.affinity.turns, nowMs, this.treatConfig);
        if (settlement.ledger === this.current.treats)
            return false;
        this.current = { ...this.current, treats: settlement.ledger };
        this.dirty = true;
        return true;
    }
    grantTreats(amount) {
        if (amount <= 0)
            return false;
        const capped = Math.min(this.treatConfig.maxTreats, this.current.treats.treats + amount);
        if (capped === this.current.treats.treats)
            return false;
        this.current = { ...this.current, treats: { ...this.current.treats, treats: capped } };
        this.dirty = true;
        return true;
    }
    spendTreats(amount) {
        const stock = this.current.treats.treats;
        if (amount <= 0 || stock < amount)
            return { ok: false };
        this.current = { ...this.current, treats: { ...this.current.treats, treats: stock - amount } };
        this.dirty = true;
        return { ok: true };
    }
    rewardTurn(sessionId, turn, nowMs) {
        const last = this.rewardedTurns.get(sessionId) ?? 0;
        if (turn <= last)
            return false;
        this.rewardedTurns.set(sessionId, turn);
        let changed = this.applyTurnReward();
        if (this.settleTreats(nowMs))
            changed = true;
        return changed;
    }
    rewardLegacyTurn(nowMs) {
        if (nowMs - this.lastLegacyTurnRewardAt < 5_000)
            return false;
        this.lastLegacyTurnRewardAt = nowMs;
        let changed = this.applyTurnReward();
        if (this.settleTreats(nowMs))
            changed = true;
        return changed;
    }
    applyTurnReward() {
        this.current = {
            ...this.current,
            affinity: applyTurnReward(this.current.affinity, this.affinityConfig),
        };
        this.dirty = true;
        return true;
    }
    interact(kind, nowMs) {
        if (kind === 'feed')
            this.settleTreats(nowMs);
        const before = this.current.affinity;
        const outcome = applyInteraction(before, kind, nowMs, this.affinityConfig);
        if (kind === 'feed' && !outcome.accepted) {
            this.current = { ...this.current, affinity: outcome.affinity };
            this.dirty = true;
            return {
                reaction: this.picker.pickAt('feedCooldown', before.feedRejects),
                delta: 0,
                affinity: this.affinityView(nowMs),
            };
        }
        if (kind === 'feed') {
            const consume = consumeTreat(this.current.treats);
            if (!consume.ok) {
                return {
                    reaction: this.picker.pick('noTreats'),
                    delta: 0,
                    affinity: this.affinityView(nowMs),
                };
            }
            this.current = { ...this.current, treats: consume.ledger };
            this.dirty = true;
        }
        this.current = { ...this.current, affinity: outcome.affinity };
        this.dirty = true;
        const count = kind === 'pet'
            ? outcome.accepted ? before.pets : before.petRejects
            : before.feeds;
        return {
            reaction: this.picker.pickAt(outcome.accepted ? kind : 'petCooldown', count),
            delta: outcome.delta,
            affinity: this.affinityView(nowMs),
        };
    }
    affinityView(nowMs) {
        return affinityViewOf(this.current.affinity, nowMs, this.affinityConfig, this.rankLadder);
    }
}
