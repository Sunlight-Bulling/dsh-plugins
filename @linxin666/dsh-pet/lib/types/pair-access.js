import { isLoopbackRequest } from "./loopback.js";
/**
 * Whether this request may enter the plugin's host routes.
 * @param ctx - host context; may expose `connection` or legacy `remoteWebUiPairing`.
 * @param request - the incoming HTTP request.
 * @returns true for loopback, an official host-admitted connection, or a paired-device cookie.
 */
export function isPairedOrLoopbackAllowed(ctx, request) {
    if (isLoopbackRequest(request))
        return true;
    if (admittedByConnection(ctx, request))
        return true;
    return lookupPairing(ctx)?.isPairedDevice(request) === true;
}
function admittedByConnection(ctx, request) {
    try {
        const candidate = typeof ctx.get === 'function'
            ? ctx.get('connection', false)
            : ctx.connection;
        if (candidate === undefined || candidate === null || typeof candidate.admit !== 'function') {
            return false;
        }
        const admission = candidate.admit(request);
        return admission !== undefined && admission !== null && admission.rejection === undefined && admission.peer !== undefined;
    }
    catch {
        return false;
    }
}
/**
 * The pairing service, or undefined when this composition does not expose it.
 *
 * Two lookups exist because the fence is shared with test harnesses that hand
 * over a bare object: a real cordis context resolves services through `get`, a
 * harness may carry the property directly. `get(name, false)` is the
 * non-strict form, so an unloaded service answers undefined rather than
 * throwing. Reading an un-injected service as a PROPERTY throws instead
 * (`cannot get property "remoteWebUiPairing" without inject`); a trust fence
 * must answer "not paired" in that case, never leak the error into the route
 * handler, where the host web server turns it into an empty-body 400 (#1942).
 */
function lookupPairing(ctx) {
    if (typeof ctx.get === 'function') {
        const viaGet = ctx.get('remoteWebUiPairing', false);
        return isPairingAccess(viaGet) ? viaGet : undefined;
    }
    try {
        const viaProperty = ctx.remoteWebUiPairing;
        return isPairingAccess(viaProperty) ? viaProperty : undefined;
    }
    catch {
        return undefined;
    }
}
function isPairingAccess(value) {
    return value !== undefined
        && value !== null
        && typeof value.isPairedDevice === 'function';
}
