import { STATUS_SCENES, TOOL_CATEGORIES, WHISPER_CATEGORIES, WHISPER_RESULTS, } from "./chatter.js";
import { normalizePetRemarks } from "./remarks.js";
export const VOICE_PACK_V1 = 1;
export const PANEL_ACTIONS = ['feed', 'rename', 'hide'];
export const PANEL_LABEL_KEYS = ['feed', 'rename', 'hide', 'confirm'];
export const PANEL_STAT_KEYS = ['rank', 'treats', 'points'];
export const VOICE_POOL_LINES_MAX = 64;
export const VOICE_LINE_MAX = 160;
export const VOICE_LABEL_MAX = 40;
export const VOICE_STAT_MAX = 80;
export const RANK_LADDER_MAX = 16;
export const RANK_NAME_MAX = 24;
const PLACEHOLDER_PATTERN = /{[^{}]*}/g;
const PLACEHOLDER_WHITELIST = {
    tools: ['{tool}', '{hint}'],
    toolRemaining: ['{n}'],
    stat: ['{rank}', '{n}', '{points}'],
};
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function normalizeLine(raw, kind, onWarning) {
    const trimmed = raw.trim();
    if (trimmed === '')
        return undefined;
    let capped = trimmed.length > VOICE_LINE_MAX ? trimmed.slice(0, VOICE_LINE_MAX) : trimmed;
    const dangling = capped.lastIndexOf('{');
    if (dangling !== -1 && capped.indexOf('}', dangling) === -1) {
        onWarning('line cut at an unterminated placeholder; tail dropped: ' + capped.slice(0, 40) + '...');
        capped = capped.slice(0, dangling);
    }
    if (capped === '')
        return undefined;
    const allowed = PLACEHOLDER_WHITELIST[kind];
    const tokens = capped.match(PLACEHOLDER_PATTERN) ?? [];
    for (const token of tokens) {
        if (allowed?.includes(token) === true)
            continue;
        const preview = capped.length > 40 ? capped.slice(0, 40) + '...' : capped;
        onWarning('line dropped (unsupported placeholder ' + token + '): ' + preview);
        return undefined;
    }
    return capped;
}
export function normalizePool(raw, kind, onWarning = () => { }) {
    if (raw === undefined)
        return undefined;
    const entries = typeof raw === 'string' ? [raw] : Array.isArray(raw) ? raw : undefined;
    if (entries === undefined) {
        onWarning('pool must be a string or an array of strings');
        return undefined;
    }
    if (entries.length > VOICE_POOL_LINES_MAX) {
        onWarning('pool has more than ' + VOICE_POOL_LINES_MAX + ' lines; extra lines are ignored');
    }
    const pool = [];
    for (const entry of entries.slice(0, VOICE_POOL_LINES_MAX)) {
        if (typeof entry !== 'string') {
            onWarning('non-string pool entry dropped');
            continue;
        }
        const line = normalizeLine(entry, kind, onWarning);
        if (line !== undefined)
            pool.push(line);
    }
    return pool;
}
export function normalizeWhisperCategories(raw, onWarning = () => { }) {
    if (raw === undefined)
        return undefined;
    if (!isRecord(raw)) {
        onWarning('whispers.categories must be an object');
        return undefined;
    }
    const pools = {};
    for (const key of Object.keys(raw)) {
        if (!WHISPER_CATEGORIES.includes(key)) {
            onWarning('unknown whisper category ' + key + ' ignored');
            continue;
        }
        const pool = normalizePool(raw[key], 'whisperCategory', onWarning);
        if (pool !== undefined)
            pools[key] = pool;
    }
    return Object.keys(pools).length > 0 ? pools : undefined;
}
export function normalizeWhisperResults(raw, onWarning = () => { }) {
    if (raw === undefined)
        return undefined;
    if (!isRecord(raw)) {
        onWarning('whispers.results must be an object');
        return undefined;
    }
    const pools = {};
    for (const key of Object.keys(raw)) {
        if (!WHISPER_RESULTS.includes(key)) {
            onWarning('unknown whisper result ' + key + ' ignored');
            continue;
        }
        const pool = normalizePool(raw[key], 'whisperResult', onWarning);
        if (pool !== undefined)
            pools[key] = pool;
    }
    return Object.keys(pools).length > 0 ? pools : undefined;
}
function rankName(raw, index, field, onWarning) {
    if (typeof raw !== 'string') {
        onWarning('panel.ranks[' + index + '].' + field + ' must be a string');
        return undefined;
    }
    const trimmed = raw.trim();
    if (trimmed === '' || trimmed.length > RANK_NAME_MAX) {
        onWarning('panel.ranks[' + index + '].' + field + ' must be 1-' + RANK_NAME_MAX + ' characters');
        return undefined;
    }
    return trimmed;
}
export function normalizeRankLadder(raw, onWarning = () => { }) {
    if (!Array.isArray(raw)) {
        onWarning('panel.ranks must be an array');
        return undefined;
    }
    if (raw.length === 0 || raw.length > RANK_LADDER_MAX) {
        onWarning('panel.ranks must contain 1-' + RANK_LADDER_MAX + ' entries');
        return undefined;
    }
    const ladder = [];
    let previousMin = -1;
    for (let index = 0; index < raw.length; index++) {
        const entry = raw[index];
        if (!isRecord(entry)) {
            onWarning('panel.ranks[' + index + '] must be an object');
            return undefined;
        }
        const min = entry.min;
        if (typeof min !== 'number' || !Number.isSafeInteger(min) || min < 0) {
            onWarning('panel.ranks[' + index + '].min must be a non-negative integer');
            return undefined;
        }
        if (index === 0 && min !== 0) {
            onWarning('panel.ranks must start at min 0');
            return undefined;
        }
        if (min <= previousMin) {
            onWarning('panel.ranks must be sorted ascending with unique min values');
            return undefined;
        }
        previousMin = min;
        const defaultName = rankName(entry.name, index, 'name', onWarning);
        if (defaultName === undefined)
            return undefined;
        let nameEn;
        if (entry.nameEn !== undefined) {
            nameEn = rankName(entry.nameEn, index, 'nameEn', onWarning);
            if (nameEn === undefined)
                return undefined;
        }
        ladder.push({ min, name: defaultName, ...(nameEn === undefined ? {} : { nameEn }) });
    }
    return ladder;
}
export function normalizePanel(raw, onWarning = () => { }) {
    if (!isRecord(raw)) {
        onWarning('panel must be an object');
        return undefined;
    }
    const panel = {};
    const labelsRaw = raw.labels;
    if (labelsRaw !== undefined) {
        if (!isRecord(labelsRaw)) {
            onWarning('panel.labels must be an object');
        }
        else {
            const labels = {};
            for (const key of PANEL_LABEL_KEYS) {
                const value = labelsRaw[key];
                if (value === undefined)
                    continue;
                if (typeof value !== 'string') {
                    onWarning('panel.labels.' + key + ' must be a string');
                    continue;
                }
                const line = normalizeLine(value, 'label', onWarning);
                if (line !== undefined)
                    labels[key] = line.slice(0, VOICE_LABEL_MAX);
            }
            if (Object.keys(labels).length > 0)
                panel.labels = labels;
        }
    }
    const statsRaw = raw.stats;
    if (statsRaw !== undefined) {
        if (!isRecord(statsRaw)) {
            onWarning('panel.stats must be an object');
        }
        else {
            const stats = {};
            for (const key of PANEL_STAT_KEYS) {
                const value = statsRaw[key];
                if (value === undefined)
                    continue;
                if (typeof value !== 'string') {
                    onWarning('panel.stats.' + key + ' must be a string');
                    continue;
                }
                const line = normalizeLine(value, 'stat', onWarning);
                if (line !== undefined)
                    stats[key] = line.slice(0, VOICE_STAT_MAX);
            }
            if (Object.keys(stats).length > 0)
                panel.stats = stats;
        }
    }
    const actionsRaw = raw.actions;
    if (actionsRaw !== undefined) {
        if (!Array.isArray(actionsRaw)) {
            onWarning('panel.actions must be an array');
        }
        else {
            const seen = new Set();
            for (const entry of actionsRaw) {
                if (typeof entry !== 'string' || !PANEL_ACTIONS.includes(entry)) {
                    onWarning('unknown panel action dropped: ' + String(entry));
                    continue;
                }
                seen.add(entry);
            }
            panel.actions = PANEL_ACTIONS.filter(action => seen.has(action));
        }
    }
    const ranksRaw = raw.ranks;
    if (ranksRaw !== undefined) {
        const ladder = normalizeRankLadder(ranksRaw, onWarning);
        if (ladder !== undefined)
            panel.ranks = ladder;
    }
    if (panel.labels === undefined && panel.stats === undefined
        && panel.actions === undefined && panel.ranks === undefined)
        return undefined;
    return panel;
}
export const VOICE_PACK_KEYS = new Set(['$schema', 'voicePackVersion', 'status', 'tools', 'toolRemaining', 'whispers', 'panel', 'remarks', 'ranks']);
export const WHISPER_KEYS = new Set(['categories', 'results']);
export function normalizeVoicePack(raw, onWarning = () => { }) {
    if (raw === undefined)
        return undefined;
    if (!isRecord(raw)) {
        onWarning('voice.json must be a JSON object; the file is ignored');
        return undefined;
    }
    for (const key of Object.keys(raw)) {
        if (!VOICE_PACK_KEYS.has(key))
            onWarning('unknown top-level field ' + key + ' ignored');
    }
    const version = raw.voicePackVersion;
    if (version !== undefined && (typeof version !== 'number' || version !== VOICE_PACK_V1)) {
        onWarning('voicePackVersion ' + String(version) + ' is not supported; reading as v1 best-effort');
    }
    const overrides = {};
    const statusRaw = raw.status;
    if (statusRaw !== undefined) {
        if (!isRecord(statusRaw)) {
            onWarning('status must be an object');
        }
        else {
            for (const key of Object.keys(statusRaw)) {
                if (!STATUS_SCENES.includes(key)) {
                    onWarning('unknown status scene ' + key + ' ignored');
                    continue;
                }
                const pool = normalizePool(statusRaw[key], 'status', onWarning);
                if (pool !== undefined && pool.length > 0) {
                    overrides.status = { ...overrides.status, [key]: pool };
                }
            }
        }
    }
    const toolsRaw = raw.tools;
    if (toolsRaw !== undefined) {
        if (!isRecord(toolsRaw)) {
            onWarning('tools must be an object');
        }
        else {
            for (const key of Object.keys(toolsRaw)) {
                if (!TOOL_CATEGORIES.includes(key)) {
                    onWarning('unknown tool family ' + key + ' ignored');
                    continue;
                }
                const pool = normalizePool(toolsRaw[key], 'tools', onWarning);
                if (pool !== undefined && pool.length > 0) {
                    overrides.tools = { ...overrides.tools, [key]: pool };
                }
            }
        }
    }
    const remainingRaw = raw.toolRemaining;
    if (remainingRaw !== undefined) {
        const pool = normalizePool(remainingRaw, 'toolRemaining', onWarning);
        if (pool !== undefined && pool.length > 0)
            overrides.toolRemaining = pool;
    }
    const whispersRaw = raw.whispers;
    if (whispersRaw !== undefined) {
        if (!isRecord(whispersRaw)) {
            onWarning('whispers must be an object');
        }
        else {
            for (const key of Object.keys(whispersRaw)) {
                if (key === 'generic' || key === 'rules') {
                    onWarning('whispers.' + key + ' is no longer supported and was ignored');
                }
                else if (!WHISPER_KEYS.has(key)) {
                    onWarning('unknown whispers field ' + key + ' ignored');
                }
            }
            const categories = normalizeWhisperCategories(whispersRaw.categories, onWarning);
            const results = normalizeWhisperResults(whispersRaw.results, onWarning);
            if (categories !== undefined || results !== undefined) {
                overrides.whispers = {
                    ...(categories === undefined ? {} : { categories }),
                    ...(results === undefined ? {} : { results }),
                };
            }
        }
    }
    const panel = raw.panel === undefined ? undefined : normalizePanel(raw.panel, onWarning);
    const remarks = raw.remarks === undefined ? undefined : normalizePetRemarks(raw.remarks, onWarning);
    const ranksRaw = raw.ranks;
    let ranks;
    if (ranksRaw !== undefined) {
        if (!isRecord(ranksRaw)) {
            onWarning('ranks must be an object');
        }
        else {
            const out = {};
            for (const [key, value] of Object.entries(ranksRaw)) {
                if (typeof value === 'string' && value.trim() !== '') {
                    out[key] = value.trim().slice(0, VOICE_STAT_MAX);
                }
                else {
                    onWarning('invalid rank name for ' + key);
                }
            }
            if (Object.keys(out).length > 0)
                ranks = out;
        }
    }
    if (overrides.status === undefined && overrides.tools === undefined
        && overrides.toolRemaining === undefined && overrides.whispers === undefined
        && panel === undefined && remarks === undefined && ranks === undefined) {
        return undefined;
    }
    return {
        overrides,
        ...(panel === undefined ? {} : { panel }),
        ...(remarks === undefined ? {} : { remarks }),
        ...(ranks === undefined ? {} : { ranks }),
    };
}
export function mergeVoicePacks(...layers) {
    const overrides = {};
    const labels = {};
    const stats = {};
    let remarks;
    let ranks;
    let panelRanks;
    let actions;
    let panelSeen = false;
    let any = false;
    for (const layer of layers) {
        if (layer === undefined)
            continue;
        any = true;
        if (layer.overrides.status !== undefined) {
            overrides.status = { ...overrides.status, ...layer.overrides.status };
        }
        if (layer.overrides.tools !== undefined) {
            overrides.tools = { ...overrides.tools, ...layer.overrides.tools };
        }
        if (layer.overrides.toolRemaining !== undefined)
            overrides.toolRemaining = layer.overrides.toolRemaining;
        if (layer.overrides.whispers !== undefined) {
            overrides.whispers = { ...overrides.whispers, ...layer.overrides.whispers };
        }
        if (layer.panel !== undefined) {
            panelSeen = true;
            if (layer.panel.labels !== undefined)
                Object.assign(labels, layer.panel.labels);
            if (layer.panel.stats !== undefined)
                Object.assign(stats, layer.panel.stats);
            if (layer.panel.actions !== undefined)
                actions = layer.panel.actions;
            if (layer.panel.ranks !== undefined)
                panelRanks = layer.panel.ranks;
        }
        if (layer.remarks !== undefined) {
            remarks = { ...(remarks ?? {}), ...layer.remarks };
        }
        if (layer.ranks !== undefined) {
            ranks = { ...(ranks ?? {}), ...layer.ranks };
        }
    }
    if (!any)
        return undefined;
    const panel = {
        ...(Object.keys(labels).length > 0 ? { labels } : {}),
        ...(Object.keys(stats).length > 0 ? { stats } : {}),
        ...(actions === undefined ? {} : { actions }),
        ...(panelRanks === undefined ? {} : { ranks: panelRanks }),
    };
    const panelEmpty = panel.labels === undefined && panel.stats === undefined
        && panel.actions === undefined && panel.ranks === undefined;
    return {
        overrides,
        ...(panelSeen && !panelEmpty ? { panel } : {}),
        ...(remarks !== undefined ? { remarks } : {}),
        ...(ranks !== undefined ? { ranks } : {}),
    };
}
