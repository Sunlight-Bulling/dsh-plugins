const SHA256_HANDLE_PREFIX = /^sha256:/i;
const CANONICAL_SHA256_ID = /^sha256:[0-9a-f]{64}$/i;
const PROJECTED_SHA256_HANDLE = /^sha256:[0-9a-f]{8,63}$/i;
const TOOL_FIELDS = Object.freeze({
    vision_describe: { arrays: ['attachmentIds', 'paths'] },
    vision_bootstrap: { arrays: ['attachmentIds', 'paths'] },
    vision_materialize: { scalars: ['image'] },
    vision_ground: { scalars: ['image'] },
    vision_detect: { scalars: ['image'] },
    vision_crop: { scalars: ['image'] },
    vision_present: { scalars: ['image'] },
    vision_pixel_diff: { scalars: ['original', 'rebuilt'] },
    vision_colors: { scalars: ['image'] },
    vision_ocr: { scalars: ['image'] },
    vision_trace: { scalars: ['image'] },
    vision_extract_foreground: { scalars: ['image'] },
});
function objectRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
        ? value
        : undefined;
}
function attachmentIdOf(ref) {
    const value = objectRecord(ref);
    if (value === undefined)
        return undefined;
    const raw = value.attachmentId ?? value.id;
    if (raw === undefined || raw === null)
        return undefined;
    const id = String(raw).trim();
    return id === '' ? undefined : id;
}
function sessionMessages(session) {
    try {
        if (!session || typeof session.deriveMessages !== 'function')
            return [];
        const messages = session.deriveMessages();
        return Array.isArray(messages) ? messages : [];
    }
    catch {
        return [];
    }
}
function collectImageRefsFromBlocks(blocks, visit) {
    if (!Array.isArray(blocks))
        return false;
    for (const block of blocks) {
        const value = objectRecord(block);
        if (value === undefined)
            continue;
        if (value.type === 'image') {
            const attachment = objectRecord(value.attachment);
            if (attachment !== undefined && visit(attachment) === true)
                return true;
        }
        if (Array.isArray(value.content) && collectImageRefsFromBlocks(value.content, visit))
            return true;
    }
    return false;
}
function collectImageRefsFromMessages(messages, visit) {
    if (!Array.isArray(messages))
        return;
    for (const message of messages) {
        if (collectImageRefsFromBlocks(objectRecord(message)?.content, visit))
            return;
    }
}
/**
 * The current Session's derived image blocks are already authorized as that
 * Session's content. Reuse this same collector for projected short handles
 * and target-only cold attachment recovery; neither may scan other Sessions.
 */
export function visitSessionImageAttachmentRefs(session, visit) {
    collectImageRefsFromMessages(sessionMessages(session), visit);
}
export function sessionImageAttachmentRefs(session) {
    const refs = [];
    visitSessionImageAttachmentRefs(session, ref => { refs.push(ref); });
    return refs;
}
function authorizedRefs(agent) {
    const unique = new Map();
    const add = (ref) => {
        const id = attachmentIdOf(ref);
        if (id !== undefined && !unique.has(id))
            unique.set(id, ref);
    };
    collectImageRefsFromMessages(sessionMessages(agent?.session), add);
    collectImageRefsFromMessages(agent?.inbox?.nextTurn, add);
    collectImageRefsFromMessages(agent?.inbox?.nextStep, add);
    return unique;
}
export function isProjectedAttachmentHandle(value) {
    return typeof value === 'string' && PROJECTED_SHA256_HANDLE.test(value.trim());
}
function isSha256HandleLike(value) {
    return typeof value === 'string' && SHA256_HANDLE_PREFIX.test(value.trim());
}
function isCanonicalSha256Id(value) {
    return CANONICAL_SHA256_ID.test(value.trim());
}
/**
 * Resolve DSH's model-facing text-only image alias back to one canonical
 * attachment ref without changing durable attachment identity semantics.
 *
 * DSH currently projects `sha256:<full digest>` to a short `sha256:<prefix>`
 * for text-only requests. The alias is not globally addressable: it is valid
 * only when exactly one image authorized by the current Session has that
 * prefix. Zero or multiple matches fail closed.
 */
export function resolveProjectedAttachmentHandle(handle, context = {}) {
    const { agent } = context;
    const token = typeof handle === 'string' ? handle.trim() : '';
    if (!isProjectedAttachmentHandle(token))
        return { kind: 'not-projected', value: handle };
    return resolveAuthorizedCandidate(token, context, indexProjectedMatches(agent, new Set([token.toLowerCase()])).get(token.toLowerCase()));
}
// A null candidate is an ambiguous prefix; an absent key has no authorized
// match. Group requested prefixes by length, then inspect every unique ref
// once. Never build a global index or retain it across separate tool calls.
function indexProjectedMatches(agent, wanted) {
    const matches = new Map();
    if (wanted.size === 1) {
        const token = wanted.values().next().value;
        if (token === undefined)
            return matches;
        for (const [id, ref] of authorizedRefs(agent)) {
            if (!id.toLowerCase().startsWith(token))
                continue;
            if (matches.has(token)) {
                matches.set(token, null);
                break;
            }
            matches.set(token, ref);
        }
        return matches;
    }
    const lengths = new Set([...wanted].map(token => token.length));
    for (const [canonicalId, ref] of authorizedRefs(agent)) {
        const id = canonicalId.toLowerCase();
        for (const length of lengths) {
            if (id.length < length)
                continue;
            const prefix = id.slice(0, length);
            if (wanted.has(prefix))
                matches.set(prefix, matches.has(prefix) ? null : ref);
        }
    }
    return matches;
}
function resolveAuthorizedCandidate(token, { sessionVisionIndex, agent }, candidate) {
    if (candidate === null)
        return { kind: 'ambiguous', handle: token };
    if (candidate === undefined)
        return { kind: 'unknown', handle: token };
    const session = agent?.session;
    const canonicalId = attachmentIdOf(candidate);
    if (candidate === undefined || canonicalId === undefined)
        return { kind: 'unknown', handle: token };
    // The Session event/inbox proves authorization; warm the canonical bounded
    // index with that exact Host-owned ref, then require the index to hand it
    // back. This keeps all downstream tools on the same recovery/identity seam.
    try {
        sessionVisionIndex?.recordAttachments?.(session, [candidate]);
    }
    catch {
        // Authorization is still fail-closed if the bounded cache cannot be warmed.
    }
    if (!sessionVisionIndex || typeof sessionVisionIndex.lookupAttachment !== 'function') {
        return { kind: 'unknown', handle: token };
    }
    const ref = sessionVisionIndex.lookupAttachment(session, canonicalId);
    if (ref === undefined)
        return { kind: 'unknown', handle: token };
    return { kind: 'resolved', handle: token, canonicalId, ref };
}
function canonicalizeValue(value, context, resolve) {
    if (!isSha256HandleLike(value))
        return value;
    if (isCanonicalSha256Id(value))
        return value;
    if (!isProjectedAttachmentHandle(value)) {
        throw new Error(`${context.toolName}: invalid attachment handle "${value.trim()}" ` +
            '(sha256 attachment handles must be a canonical id or a DSH-projected 8+ hex prefix)');
    }
    const result = resolve(value.trim());
    if (result.kind === 'resolved')
        return result.canonicalId;
    if (result.kind === 'ambiguous') {
        throw new Error(`${context.toolName}: ambiguous attachment handle "${result.handle}" ` +
            '(multiple images in this conversation share that prefix; use a full attachment id or attach the image again)');
    }
    if (result.kind === 'unknown') {
        throw new Error(`${context.toolName}: unknown attachment handle "${result.handle}" ` +
            '(it is not authorized by an image in this conversation; attach the image again if needed)');
    }
    return value;
}
function canonicalizeArgs(args, context, fields) {
    const record = objectRecord(args);
    if (record === undefined)
        return args;
    // Capture the authorized surface lazily, only when the first valid short
    // handle is actually resolved. The whole canonicalization is synchronous;
    // the Session/inbox is not mutated by the bounded index's record/lookup.
    // Canonical IDs, ordinary paths and prose need no Session observation.
    let matches;
    const resolve = (token) => {
        if (matches === undefined) {
            const wanted = new Set();
            const add = (value) => {
                if (typeof value === 'string' && isProjectedAttachmentHandle(value))
                    wanted.add(value.trim().toLowerCase());
            };
            for (const field of fields.scalars ?? [])
                add(record[field]);
            for (const field of fields.arrays ?? []) {
                const values = record[field];
                if (Array.isArray(values))
                    values.forEach(add);
            }
            matches = indexProjectedMatches(context.agent, wanted);
        }
        return resolveAuthorizedCandidate(token, context, matches.get(token.toLowerCase()));
    };
    let next;
    for (const field of fields.scalars ?? []) {
        if (!Object.hasOwn(record, field))
            continue;
        const value = canonicalizeValue(record[field], context, resolve);
        if (value !== record[field]) {
            next ??= { ...record };
            next[field] = value;
        }
    }
    for (const field of fields.arrays ?? []) {
        const values = record[field];
        if (!Array.isArray(values))
            continue;
        let changed = false;
        const mapped = values.map((value) => {
            const canonical = canonicalizeValue(value, context, resolve);
            if (canonical !== value)
                changed = true;
            return canonical;
        });
        if (changed) {
            next ??= { ...record };
            next[field] = mapped;
        }
    }
    return next ?? args;
}
/**
 * Canonicalize only image-source arguments of Vision Router tools. Ordinary
 * prose fields are never scanned, so a user mentioning `sha256:deadbeef` in a
 * question cannot be rewritten accidentally. Local paths remain untouched.
 * Any sha256-shaped source is reserved for attachment identity and therefore
 * fails closed rather than falling through to cwd-relative filesystem lookup.
 */
export function wrapVisionAttachmentHandleDefinition(def, options = {}) {
    // Tool definitions arrive from the Host registry at runtime. Static generic
    // constraints cannot replace this boundary guard: partial/legacy Hosts may
    // still pass nullish or malformed values before their own validation runs.
    if (def === null || typeof def !== 'object' || typeof def.execute !== 'function')
        return def;
    const toolName = def.name;
    const fields = typeof toolName === 'string'
        ? TOOL_FIELDS[toolName]
        : undefined;
    const sessionVisionIndex = options.sessionVisionIndex;
    if (!fields || !sessionVisionIndex || typeof toolName !== 'string')
        return def;
    const execute = def.execute;
    return {
        ...def,
        execute(args, exec) {
            const nextArgs = canonicalizeArgs(args, {
                sessionVisionIndex,
                ...(exec?.agent === undefined ? {} : { agent: exec.agent }),
                toolName,
            }, fields);
            return execute.call(def, nextArgs, exec);
        },
    };
}
