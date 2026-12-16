import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizePetRemarks } from "./remarks.js";
import { mergeVoicePacks, normalizeVoicePack } from "./voice-pack.js";
import { parseDecorationManifest } from "./decoration.js";
import { imageDimensions } from "./image-dimensions.js";
import { PET_DECORATION_API_VERSION } from "./contracts/status-decoration.js";
import { dshHome } from "./dsh-home.js";
import { parsePetManifest } from "./manifest-v2.js";
import { collectModel3References } from "./model3.js";
import { DEFAULT_PET_ID } from "./defaults.js";
export const PET_ROW_ORDER = [
    'idle',
    'running-right',
    'running-left',
    'waving',
    'jumping',
    'failed',
    'waiting',
    'running',
    'review',
];
export const DEFAULT_PET_CELL = { width: 192, height: 208 };
export const DEFAULT_PET_COLUMNS = 8;
export const DEFAULT_PET_ROW_COUNT = 9;
export const DEFAULT_FRAME_COUNTS = [6, 8, 8, 4, 5, 8, 6, 6, 6];
export function petPackageRoot(importMetaUrl) {
    return fileURLToPath(new URL('../', importMetaUrl));
}
export function codexPetsDir(env = process.env, home = homedir()) {
    const raw = env.CODEX_HOME !== undefined && env.CODEX_HOME.trim() !== ''
        ? env.CODEX_HOME.trim()
        : join(home, '.codex');
    const expanded = raw === '~'
        ? home
        : (raw.startsWith('~/') || raw.startsWith('~\\')) ? join(home, raw.slice(2)) : raw;
    return join(expanded, 'pets');
}
function finiteInt(value, fallback, max) {
    return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= max
        ? value
        : fallback;
}
function assetUrl(prefix, id, file) {
    const path = file.split('/').filter(segment => segment !== '').join('/');
    return prefix + '/' + encodeURIComponent(id) + '/' + path;
}
export const DEFAULT_TRACK_PATTERNS = {
    idle: { durations: [500, 500, 600, 500, 500, 600], loop: true },
    'running-right': { durations: [300, 300, 300, 300, 300, 300, 300, 400], loop: true },
    'running-left': { durations: [300, 300, 300, 300, 300, 300, 300, 400], loop: true },
    waving: { durations: [450, 450, 450, 450], loop: true },
    jumping: { durations: [400, 400, 400, 450, 450], loop: false, fallback: 'idle' },
    failed: { durations: [550, 550, 550, 600, 650, 700, 550, 550], loop: false, fallback: 'idle' },
    waiting: { durations: [550, 550, 600, 550, 550, 600], loop: true },
    running: { durations: [330, 330, 330, 330, 330, 400], loop: true },
    review: { durations: [650, 650, 650, 650, 650, 650], loop: true },
};
const PET_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const PATH_SEGMENT_PATTERN = /^[A-Za-z0-9._-]+$/;
const PET_NAME_MAX_LENGTH = 80;
const PET_PHASES = ['idle', 'waiting', 'thinking', 'tool', 'review', 'done', 'failed'];
function normalizeSequences(raw, id, warn) {
    if (raw === undefined)
        return undefined;
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
        warn('manifest ' + id + ': sequences must be an object keyed by activity phase');
        return undefined;
    }
    const sequences = {};
    for (const [phase, value] of Object.entries(raw)) {
        if (!PET_PHASES.includes(phase)) {
            warn('manifest ' + id + ': unknown sequence phase ' + JSON.stringify(phase));
            continue;
        }
        if (!Array.isArray(value) || value.length < 5) {
            warn('manifest ' + id + ': sequence ' + phase + ' must contain at least 5 animations');
            continue;
        }
        const unknownIndex = value.findIndex(animation => typeof animation !== 'string' || !PET_ROW_ORDER.includes(animation));
        if (unknownIndex !== -1) {
            const unknown = value[unknownIndex];
            warn('manifest ' + id + ': sequence ' + phase + ' contains unknown animation ' + JSON.stringify(unknown));
            continue;
        }
        sequences[phase] = value;
    }
    return Object.keys(sequences).length === 0 ? undefined : sequences;
}
function buildTracks(rows, columns, trackOverrides, warn) {
    const tracks = {};
    for (const [row, animation] of PET_ROW_ORDER.entries()) {
        const pattern = DEFAULT_TRACK_PATTERNS[animation];
        const override = trackOverrides[animation];
        const durations = Array.isArray(override?.durations) && override.durations.length > 0
            ? override.durations.filter((value) => typeof value === 'number' && Number.isFinite(value) && value > 0)
            : pattern.durations;
        if (durations.length === 0) {
            warn('track ' + animation + ' carries no usable durations');
            return undefined;
        }
        const frameCount = Math.max(1, Math.min(rows[row], columns));
        const sized = durations.length >= frameCount
            ? durations.slice(0, frameCount)
            : Array.from({ length: frameCount }, (_, index) => durations[index % durations.length]);
        tracks[animation] = {
            frames: Array.from({ length: frameCount }, (_, index) => index),
            durations: sized,
            loop: typeof override?.loop === 'boolean' ? override.loop : pattern.loop,
            ...(override?.fallback === undefined
                ? pattern.fallback === undefined ? {} : { fallback: pattern.fallback }
                : PET_ROW_ORDER.includes(override.fallback)
                    ? { fallback: override.fallback }
                    : pattern.fallback === undefined ? {} : { fallback: pattern.fallback }),
        };
    }
    return tracks;
}
export function resolvePetManifest(raw, dir, options = {}) {
    const { assetPrefix = '/pet', warnings = [] } = options;
    const warn = (message) => { warnings.push(message); };
    if (typeof raw !== 'object' || raw === null) {
        warn('manifest is not an object');
        return undefined;
    }
    const source = raw;
    const id = typeof source.id === 'string' ? source.id.trim() : '';
    if (!PET_ID_PATTERN.test(id)) {
        warn('manifest id ' + JSON.stringify(String(source.id)) + ' is not a lowercase kebab id');
        return undefined;
    }
    const displayName = typeof source.displayName === 'string' && source.displayName.trim() !== ''
        ? source.displayName.trim().slice(0, PET_NAME_MAX_LENGTH)
        : id;
    const description = typeof source.description === 'string'
        ? source.description.trim()
        : '';
    const spritesheet = typeof source.spritesheetPath === 'string' && source.spritesheetPath.trim() !== ''
        ? source.spritesheetPath.trim()
        : 'spritesheet.webp';
    const spritesheetPath = spritesheet.split('/').filter(segment => segment !== '');
    if (spritesheetPath.length === 0
        || isAbsolute(spritesheet)
        || spritesheet.includes('\\')
        || spritesheetPath.some(segment => segment === '..' || !PATH_SEGMENT_PATTERN.test(segment))) {
        warn('manifest spritesheetPath ' + JSON.stringify(spritesheet) + ' is not a safe relative path');
        return undefined;
    }
    const rawCell = (typeof source.cell === 'object' && source.cell !== null ? source.cell : {});
    const cell = {
        width: finiteInt(rawCell.width, DEFAULT_PET_CELL.width, 2048),
        height: finiteInt(rawCell.height, DEFAULT_PET_CELL.height, 2048),
    };
    const columns = finiteInt(source.columns, DEFAULT_PET_COLUMNS, 32);
    const atlasRowCount = source.spriteVersionNumber === 2 ? 11 : DEFAULT_PET_ROW_COUNT;
    const rows = DEFAULT_FRAME_COUNTS.map((fallback, index) => {
        const value = Array.isArray(source.frames) ? source.frames[index] : undefined;
        return finiteInt(value, fallback, columns);
    });
    const remarks = normalizePetRemarks(source.remarks, message => warn('manifest ' + id + ': ' + message));
    const sequences = normalizeSequences(source.sequences, id, warn);
    const trackOverrides = (typeof source.tracks === 'object' && source.tracks !== null ? source.tracks : {});
    const tracks = buildTracks(rows, columns, trackOverrides, message => warn('manifest ' + id + ': ' + message));
    if (tracks === undefined)
        return undefined;
    const sheet = spritesheetPath.join('/');
    return {
        id,
        displayName,
        description,
        renderer: 'sprite2d',
        cell,
        columns,
        rows,
        atlasRows: atlasRowCount,
        tracks,
        ...(sequences === undefined ? {} : { sequences }),
        atlasUrl: assetUrl(assetPrefix, id, spritesheet),
        manifestUrl: assetUrl(assetPrefix, id, 'pet.json'),
        dir,
        spritesheetPath: sheet,
        servable: [sheet],
        ...(remarks === undefined ? {} : { remarks }),
    };
}
function flattenV2Sprite2d(manifest) {
    const block = manifest.sprite2d;
    if (block === undefined)
        return undefined;
    const legacy = {
        id: manifest.id,
        displayName: manifest.displayName,
        spritesheetPath: block.spritesheetPath,
    };
    if (manifest.description !== undefined)
        legacy.description = manifest.description;
    if (block.cell !== undefined)
        legacy.cell = block.cell;
    if (block.columns !== undefined)
        legacy.columns = block.columns;
    if (block.frames !== undefined)
        legacy.frames = block.frames;
    if (block.tracks !== undefined)
        legacy.tracks = block.tracks;
    if (block.atlasRows !== undefined) {
        if (block.atlasRows === 11)
            legacy.spriteVersionNumber = 2;
        else if (block.atlasRows !== DEFAULT_PET_ROW_COUNT)
            return undefined;
    }
    if (manifest.sequences !== undefined)
        legacy.sequences = manifest.sequences;
    if (manifest.remarks !== undefined)
        legacy.remarks = manifest.remarks;
    return legacy;
}
function resolveLive2dEntry(manifest, dir, options) {
    const assetPrefix = options.assetPrefix ?? '/pet';
    const record = (level, message) => {
        options.diagnostics?.push({ level, source: dir, message });
        options.warnings?.push(message);
    };
    const block = manifest.live2d;
    if (block === undefined) {
        record('error', 'pet ' + manifest.id + ': renderer live2d requires a live2d block');
        return undefined;
    }
    const modelFile = join(dir, block.model);
    let model3;
    try {
        if (guardedScannedJsonStat(modelFile, options, 'live2d model ' + block.model, PET_SCAN_LIVE2D_MODEL_CAP) === undefined) {
            statSync(modelFile);
            return undefined;
        }
        model3 = JSON.parse(readFileSync(modelFile, 'utf8'));
    }
    catch (error) {
        record('error', 'pet ' + manifest.id + ': live2d model ' + block.model + ' is not readable: '
            + (error instanceof Error ? error.message : String(error)));
        return undefined;
    }
    const { references, errors } = collectModel3References(model3);
    if (errors.length > 0) {
        for (const message of errors) {
            record('error', 'pet ' + manifest.id + ': live2d model ' + block.model + ': ' + message);
        }
        return undefined;
    }
    for (const reference of references) {
        if (!existsSync(join(dir, reference))) {
            record('warning', 'pet ' + manifest.id + ': live2d closure file missing: ' + reference);
        }
    }
    const tracks = buildTracks(DEFAULT_FRAME_COUNTS, DEFAULT_PET_COLUMNS, {}, message => record('warning', 'pet ' + manifest.id + ': ' + message));
    if (tracks === undefined)
        return undefined;
    const remarks = normalizePetRemarks(manifest.remarks, message => record('warning', 'pet ' + manifest.id + ': ' + message));
    const modelUrl = assetUrl(assetPrefix, manifest.id, block.model);
    const live2d = {
        modelUrl,
        modelPath: block.model,
        ...(block.scale === undefined ? {} : { scale: block.scale }),
        ...(block.translate === undefined ? {} : { translate: block.translate }),
        motions: block.motions,
        ...(block.expressions === undefined ? {} : { expressions: block.expressions }),
        ...(block.hitAreas === undefined ? {} : { hitAreas: block.hitAreas }),
    };
    return {
        id: manifest.id,
        displayName: manifest.displayName,
        description: manifest.description ?? '',
        renderer: 'live2d',
        live2d,
        cell: { ...DEFAULT_PET_CELL },
        columns: DEFAULT_PET_COLUMNS,
        rows: [...DEFAULT_FRAME_COUNTS],
        atlasRows: DEFAULT_PET_ROW_COUNT,
        tracks,
        atlasUrl: modelUrl,
        manifestUrl: assetUrl(assetPrefix, manifest.id, 'pet.json'),
        dir,
        spritesheetPath: block.model,
        servable: [block.model, ...references],
        ...(remarks === undefined ? {} : { remarks }),
    };
}
const FRAMES2D_FILENAME_MS = /_(\d+)\.[^.]+$/;
const FRAMES2D_FRAME_INDEX = /(\d+)(?:_\d+)?\.[^.]+$/;
const FRAMES2D_DEFAULT_FRAME_MS = 200;
const FRAMES2D_IMAGE_EXTENSIONS = new Set(['.webp', '.png', '.gif', '.jpg', '.jpeg']);
function resolveFrames2dEntry(manifest, dir, options) {
    const assetPrefix = options.assetPrefix ?? '/pet';
    const record = (level, message) => {
        options.diagnostics?.push({ level, source: dir, message });
        options.warnings?.push(message);
    };
    const block = manifest.frames2d;
    if (block === undefined) {
        record('error', 'pet ' + manifest.id + ': renderer frames2d requires a frames2d block');
        return undefined;
    }
    const root = block.dir ?? '.';
    const defaultMs = block.defaultFrameMs ?? FRAMES2D_DEFAULT_FRAME_MS;
    const idleTrack = block.phases.idle;
    const tracks = {};
    const servable = [];
    const firstFrameRel = {};
    for (const [name, track] of Object.entries(block.tracks)) {
        const trackDir = root === '.' ? name : root + '/' + name;
        let relFrames = [];
        if (track.frames !== undefined) {
            for (const frame of track.frames) {
                const rel = trackDir + '/' + frame;
                if (!existsSync(join(dir, rel))) {
                    record('warning', 'pet ' + manifest.id + ': frames2d frame missing: ' + rel);
                    continue;
                }
                relFrames.push(rel);
            }
        }
        else {
            let files = [];
            try {
                files = readdirSync(join(dir, trackDir)).filter(file => {
                    if (file.startsWith('.'))
                        return false;
                    const dot = file.lastIndexOf('.');
                    return dot > 0 && FRAMES2D_IMAGE_EXTENSIONS.has(file.slice(dot).toLowerCase());
                });
            }
            catch {
                files = [];
            }
            files.sort((a, b) => {
                const ia = FRAMES2D_FRAME_INDEX.exec(a)?.[1];
                const ib = FRAMES2D_FRAME_INDEX.exec(b)?.[1];
                if (ia !== undefined && ib !== undefined && ia !== ib)
                    return Number(ia) - Number(ib);
                return a < b ? -1 : a > b ? 1 : 0;
            });
            relFrames = files.map(file => trackDir + '/' + file);
        }
        if (relFrames.length === 0) {
            record('warning', 'pet ' + manifest.id + ': frames2d track ' + JSON.stringify(name) + ' has no frames on disk; dropped');
            continue;
        }
        const durations = relFrames.map((rel, index) => {
            if (track.frameMs !== undefined)
                return track.frameMs[index] ?? defaultMs;
            const match = FRAMES2D_FILENAME_MS.exec(rel);
            if (match !== null) {
                const ms = Number(match[1]);
                if (Number.isInteger(ms) && ms >= 16 && ms <= 5000)
                    return ms;
            }
            return defaultMs;
        });
        const loop = track.loop ?? true;
        const view = {
            frames: relFrames.map(rel => assetUrl(assetPrefix, manifest.id, rel)),
            durations,
            loop,
            ...(loop ? {} : { fallback: track.fallback ?? idleTrack }),
        };
        tracks[name] = view;
        firstFrameRel[name] = relFrames[0];
        servable.push(...relFrames);
    }
    if (tracks[idleTrack] === undefined) {
        record('error', 'pet ' + manifest.id + ': frames2d idle track ' + JSON.stringify(idleTrack) + ' has no frames on disk');
        return undefined;
    }
    const phases = { ...block.phases };
    for (const [phase, target] of Object.entries(phases)) {
        if (target !== undefined && tracks[target] === undefined) {
            record('warning', 'pet ' + manifest.id + ': frames2d phase ' + phase + ' maps to dropped track ' + JSON.stringify(target) + '; using idle');
            phases[phase] = idleTrack;
        }
    }
    let skins;
    if (block.skins !== undefined) {
        const resolved = [];
        for (const skin of block.skins) {
            if (tracks[skin.idleTrack] === undefined) {
                record('warning', 'pet ' + manifest.id + ': frames2d skin ' + JSON.stringify(skin.id) + ' idleTrack dropped; skipping');
                continue;
            }
            let clickActions;
            if (skin.clickActions !== undefined) {
                const kept = [];
                for (const action of skin.clickActions) {
                    if (tracks[action.track] === undefined) {
                        record('warning', 'pet ' + manifest.id + ': frames2d skin ' + JSON.stringify(skin.id)
                            + ' click action track ' + JSON.stringify(action.track) + ' dropped');
                        continue;
                    }
                    kept.push(action);
                }
                if (kept.length > 0)
                    clickActions = kept;
            }
            let gameplayTracks;
            if (skin.gameplayTracks !== undefined) {
                const kept = {};
                for (const [state, gTrack] of Object.entries(skin.gameplayTracks)) {
                    if (tracks[gTrack] === undefined) {
                        record('warning', 'pet ' + manifest.id + ': frames2d skin ' + JSON.stringify(skin.id)
                            + ' gameplay track override ' + JSON.stringify(state) + ' -> ' + JSON.stringify(gTrack) + ' dropped');
                        continue;
                    }
                    kept[state] = gTrack;
                }
                if (Object.keys(kept).length > 0)
                    gameplayTracks = kept;
            }
            resolved.push({ ...skin, ...(clickActions === undefined ? {} : { clickActions }), ...(gameplayTracks === undefined ? {} : { gameplayTracks }) });
        }
        if (resolved.length > 0)
            skins = resolved;
    }
    const remarks = normalizePetRemarks(manifest.remarks, message => record('warning', 'pet ' + manifest.id + ': ' + message));
    let gameplay;
    if (manifest.gameplay !== undefined) {
        gameplay = manifest.gameplay;
        if (gameplay.shop !== undefined) {
            const items = [];
            for (const item of gameplay.shop.items) {
                if (item.image === undefined) {
                    items.push(item);
                    continue;
                }
                if (!existsSync(join(dir, item.image))) {
                    record('warning', 'pet ' + manifest.id + ': gameplay shop item ' + item.id + ' image missing: ' + item.image);
                    const { image, ...rest } = item;
                    items.push(rest);
                    continue;
                }
                servable.push(item.image);
                items.push({ ...item, image: assetUrl(assetPrefix, manifest.id, item.image) });
            }
            gameplay = { ...gameplay, shop: { ...gameplay.shop, items } };
        }
    }
    const flatTracks = buildTracks(DEFAULT_FRAME_COUNTS, DEFAULT_PET_COLUMNS, {}, message => record('warning', 'pet ' + manifest.id + ': ' + message));
    if (flatTracks === undefined)
        return undefined;
    const firstAbs = join(dir, firstFrameRel[idleTrack]);
    const dims = existsSync(firstAbs) ? readImageDimensions(firstAbs) : undefined;
    const cell = dims !== undefined && dims.width >= 1 && dims.height >= 1 ? dims : { ...DEFAULT_PET_CELL };
    return {
        id: manifest.id,
        displayName: manifest.displayName,
        description: manifest.description ?? '',
        renderer: 'frames2d',
        frames2d: { tracks, phases, ...(skins === undefined ? {} : { skins }) },
        ...(gameplay === undefined ? {} : { gameplay }),
        cell,
        columns: DEFAULT_PET_COLUMNS,
        rows: [...DEFAULT_FRAME_COUNTS],
        atlasRows: DEFAULT_PET_ROW_COUNT,
        tracks: flatTracks,
        atlasUrl: tracks[idleTrack].frames[0],
        manifestUrl: assetUrl(assetPrefix, manifest.id, 'pet.json'),
        dir,
        spritesheetPath: firstFrameRel[idleTrack],
        servable,
        ...(remarks === undefined ? {} : { remarks }),
    };
}
const PET_INSTALL_STAGING_NAME = /\.install-[0-9a-z]{1,11}-[0-9a-z]{1,11}$/;
function isPetInstallStagingName(name) {
    return PET_INSTALL_STAGING_NAME.test(name);
}
function scanPetDir(dir, options) {
    if (!existsSync(dir))
        return [];
    let names = [];
    try {
        names = readdirSync(dir).filter(name => !name.startsWith('.'));
    }
    catch {
        return [];
    }
    names.sort();
    const entries = [];
    for (const name of names) {
        if (isPetInstallStagingName(name)) {
            const leftover = join(dir, name);
            const message = 'skipping install staging leftover ' + name + ' (' + leftover
                + '): an interrupted install left it behind, and it is ignored so it cannot override the finished pet with the same id';
            options.warnings?.push(message);
            options.diagnostics?.push({ level: 'warning', source: leftover, message });
            continue;
        }
        const manifestFile = join(dir, name, 'pet.json');
        if (!existsSync(manifestFile))
            continue;
        const parsed = readPetJson(manifestFile, options);
        if (parsed === undefined)
            continue;
        const entryDir = join(dir, name);
        const verdict = parsePetManifest(parsed, entryDir);
        for (const diagnostic of verdict.diagnostics) {
            options.diagnostics?.push({ level: diagnostic.level, source: entryDir, message: diagnostic.message });
            options.warnings?.push(diagnostic.message);
        }
        if (!verdict.ok)
            continue;
        let entry;
        if (verdict.manifest.renderer === 'live2d') {
            entry = resolveLive2dEntry(verdict.manifest, entryDir, options);
        }
        else if (verdict.manifest.renderer === 'frames2d') {
            entry = resolveFrames2dEntry(verdict.manifest, entryDir, options);
        }
        else {
            const legacy = flattenV2Sprite2d(verdict.manifest);
            if (legacy === undefined) {
                const note = 'pet ' + verdict.manifest.id + ': sprite2d.atlasRows only supports 9 or 11 under the v1 compat resolver';
                options.diagnostics?.push({ level: 'error', source: entryDir, message: note });
                options.warnings?.push(note);
                continue;
            }
            entry = resolvePetManifest(legacy, entryDir, options);
        }
        if (entry === undefined)
            continue;
        const voice = loadVoicePackFile(join(entryDir, 'voice.json'), options);
        entries.push({ ...entry, ...(voice === undefined ? {} : { voice }) });
    }
    return entries;
}
function readPetJson(file, options) {
    if (guardedScannedJsonStat(file, options, 'pet manifest') === undefined)
        return undefined;
    try {
        return JSON.parse(readFileSync(file, 'utf8'));
    }
    catch (error) {
        options.warnings?.push('skipping ' + file + ': ' + (error instanceof Error ? error.message : String(error)));
        return undefined;
    }
}
export const PET_SCAN_JSON_CAP = 64 * 1024;
export const PET_SCAN_LIVE2D_MODEL_CAP = 32 * 1024 * 1024;
function guardedScannedJsonStat(file, options, what, cap = PET_SCAN_JSON_CAP) {
    let st;
    try {
        st = statSync(file);
    }
    catch {
        return undefined;
    }
    const warn = (message) => {
        options.warnings?.push(file + ': ' + message);
        options.diagnostics?.push({ level: 'warning', source: file, message: file + ': ' + message });
    };
    if (!st.isFile()) {
        warn(what + ' is not a regular file; ignored');
        return undefined;
    }
    if (st.size > cap) {
        warn(what + ' exceeds the ' + cap + '-byte scan ceiling; ignored');
        return undefined;
    }
    return st;
}
function loadVoicePackFile(file, options) {
    if (!existsSync(file))
        return undefined;
    if (guardedScannedJsonStat(file, options, 'voice pack') === undefined)
        return undefined;
    const warn = (message) => {
        options.warnings?.push(file + ': ' + message);
        options.diagnostics?.push({ level: 'warning', source: file, message: file + ': ' + message });
    };
    let raw;
    try {
        raw = JSON.parse(readFileSync(file, 'utf8'));
    }
    catch (error) {
        warn('voice pack is not valid JSON; ignored: ' + (error instanceof Error ? error.message : String(error)));
        return undefined;
    }
    return normalizeVoicePack(raw, warn);
}
export const DECORATION_ASSET_PREFIX = '/api/pet/decoration';
function readImageDimensions(file) {
    let header;
    try {
        const fd = openSync(file, 'r');
        try {
            header = Buffer.alloc(64);
            const read = readSync(fd, header, 0, header.length, 0);
            if (read < 0)
                return undefined;
            header = header.subarray(0, read);
        }
        finally {
            closeSync(fd);
        }
    }
    catch {
        return undefined;
    }
    return imageDimensions(header);
}
function scanDecorationDir(dir, options) {
    if (!existsSync(dir))
        return [];
    let names = [];
    try {
        names = readdirSync(dir).filter(name => !name.startsWith('.'));
    }
    catch {
        return [];
    }
    names.sort();
    const entries = [];
    for (const name of names) {
        const entryDir = join(dir, name);
        const manifestFile = join(entryDir, 'decoration.json');
        if (!existsSync(manifestFile))
            continue;
        if (guardedScannedJsonStat(manifestFile, options, 'decoration descriptor') === undefined)
            continue;
        let raw;
        try {
            raw = JSON.parse(readFileSync(manifestFile, 'utf8'));
        }
        catch (error) {
            const message = 'skipping ' + manifestFile + ': ' + (error instanceof Error ? error.message : String(error));
            options.warnings?.push(message);
            options.diagnostics?.push({ level: 'error', source: entryDir, message });
            continue;
        }
        const verdict = parseDecorationManifest(raw, manifestFile);
        for (const diagnostic of verdict.diagnostics) {
            options.diagnostics?.push({ level: diagnostic.level, source: entryDir, message: diagnostic.message });
            options.warnings?.push(diagnostic.message);
        }
        if (!verdict.ok)
            continue;
        const manifest = verdict.manifest;
        if (!existsSync(join(entryDir, manifest.entry))) {
            const message = 'decoration ' + manifest.id + ': strip file missing: ' + manifest.entry;
            options.warnings?.push(message);
            options.diagnostics?.push({ level: 'warning', source: entryDir, message });
        }
        else {
            const actual = readImageDimensions(join(entryDir, manifest.entry));
            if (actual !== undefined) {
                const expectedWidth = manifest.cell.width * manifest.columns;
                if (actual.width !== expectedWidth || actual.height !== manifest.cell.height) {
                    const message = 'decoration ' + manifest.id + ': strip ' + actual.width + 'x' + actual.height
                        + ' does not match cell ' + manifest.cell.width + 'x' + manifest.cell.height + ' x ' + manifest.columns
                        + ' columns (expected ' + expectedWidth + 'x' + manifest.cell.height + '); frames will render wrong';
                    options.warnings?.push(message);
                    options.diagnostics?.push({ level: 'warning', source: entryDir, message });
                }
            }
        }
        entries.push({
            apiVersion: PET_DECORATION_API_VERSION,
            id: manifest.id,
            dir: entryDir,
            entryPath: manifest.entry,
            servable: ['decoration.json', manifest.entry],
            license: manifest.license,
            assetBase: DECORATION_ASSET_PREFIX + '/' + encodeURIComponent(manifest.id),
            entryUrl: DECORATION_ASSET_PREFIX + '/' + encodeURIComponent(manifest.id) + '/' + manifest.entry,
            cell: manifest.cell,
            columns: manifest.columns,
            durations: manifest.durations,
            loop: manifest.loop,
            phases: manifest.phases,
        });
    }
    return entries;
}
export function loadPetRegistry(options) {
    const { packageRoot, assetPrefix = '/pet' } = options;
    const warnings = [];
    const diagnostics = [];
    const byId = new Map();
    const builtinIds = new Set();
    for (const entry of scanPetDir(join(packageRoot, 'assets'), { assetPrefix, warnings, diagnostics })) {
        if (byId.has(entry.id)) {
            warnings.push('duplicate built-in pet id ' + entry.id + '; the first one wins');
            continue;
        }
        byId.set(entry.id, entry);
        builtinIds.add(entry.id);
    }
    const petsDir = options.petsDir ?? codexPetsDir();
    if (petsDir !== '') {
        for (const entry of scanPetDir(petsDir, { assetPrefix, warnings, diagnostics })) {
            if (byId.has(entry.id))
                warnings.push('custom pet ' + entry.id + ' overrides the built-in one');
            byId.set(entry.id, entry);
        }
    }
    const dshPetsDir = options.dshPetsDir ?? join(dshHome(), 'pets');
    let globalVoice;
    if (dshPetsDir !== '') {
        for (const entry of scanPetDir(dshPetsDir, { assetPrefix, warnings, diagnostics })) {
            if (byId.has(entry.id))
                warnings.push('user pet ' + entry.id + ' overrides an earlier registration');
            byId.set(entry.id, entry);
        }
        globalVoice = loadVoicePackFile(join(dshPetsDir, '.voice.json'), { warnings, diagnostics });
    }
    for (const manifest of options.extra ?? []) {
        const raw = manifest.spritesheetPath;
        const dir = raw === undefined || isAbsolute(raw)
            ? join(packageRoot, 'assets', 'extra')
            : dirname(resolve(packageRoot, raw));
        const source = raw === undefined || isAbsolute(raw)
            ? manifest
            : { ...manifest, spritesheetPath: basename(raw) };
        const entry = resolvePetManifest(source, dir, { assetPrefix, warnings });
        if (entry === undefined)
            continue;
        if (byId.has(entry.id))
            warnings.push('composed pet ' + entry.id + ' overrides an earlier registration');
        byId.set(entry.id, entry);
    }
    const decorationById = new Map();
    for (const entry of scanDecorationDir(join(packageRoot, 'assets', 'decorations'), { warnings, diagnostics })) {
        decorationById.set(entry.id, entry);
    }
    if (dshPetsDir !== '') {
        for (const entry of scanDecorationDir(join(dshPetsDir, 'decorations'), { warnings, diagnostics })) {
            if (decorationById.has(entry.id)) {
                warnings.push('user decoration ' + entry.id + ' overrides the built-in one');
            }
            decorationById.set(entry.id, entry);
        }
    }
    const entries = [...byId.values()];
    const decorations = [...decorationById.values()];
    return {
        entries,
        warnings,
        diagnostics,
        byId: (id) => byId.get(id),
        defaultEntry: () => entries.find(entry => (entry.id === DEFAULT_PET_ID && builtinIds.has(entry.id))) ?? entries.find(entry => builtinIds.has(entry.id)) ?? entries[0],
        ...(globalVoice === undefined ? {} : { globalVoice }),
        decorations,
        decorationById: (id) => decorationById.get(id),
    };
}
export const DEFAULT_DECORATION_ID = 'whale';
export function decorationView(entry) {
    return {
        apiVersion: PET_DECORATION_API_VERSION,
        id: entry.id,
        assetBase: entry.assetBase,
        entryUrl: entry.entryUrl,
        cell: entry.cell,
        columns: entry.columns,
        durations: entry.durations,
        loop: entry.loop,
        phases: entry.phases,
    };
}
export function petEntryView(entry, globalVoice) {
    const panel = globalVoice === undefined
        ? entry.voice?.panel
        : mergeVoicePacks(globalVoice, entry.voice)?.panel;
    return {
        id: entry.id,
        displayName: entry.displayName,
        description: entry.description,
        renderer: entry.renderer,
        ...(entry.live2d === undefined ? {} : { live2d: entry.live2d }),
        ...(entry.frames2d === undefined ? {} : { frames2d: entry.frames2d }),
        ...(entry.gameplay === undefined ? {} : { gameplay: entry.gameplay }),
        cell: entry.cell,
        columns: entry.columns,
        rows: entry.rows,
        atlasRows: entry.atlasRows,
        tracks: entry.tracks,
        ...(entry.sequences === undefined ? {} : { sequences: entry.sequences }),
        atlasUrl: entry.atlasUrl,
        manifestUrl: entry.manifestUrl,
        ...(panel === undefined ? {} : { panel }),
    };
}
export function petAtlasFile(entry) {
    return join(entry.dir, entry.spritesheetPath);
}
