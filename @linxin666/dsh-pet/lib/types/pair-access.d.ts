/**
 * Trust fence shared by plugins that expose host routes: loopback (the
 * desktop) always passes; requests admitted by the official Host `connection`
 * service (`admit(request)`, covering official remote-connection paired
 * browsers and trusted hosts) pass; a legacy paired-device cookie service is
 * also accepted when present. Without either service the fence stays
 * loopback-only.
 *
 * Per-package wrappers (access.ts) call this with their own name so each
 * plugin keeps a self-describing export; the security decision lives only
 * here.
 */
import type { IncomingMessage } from 'node:http';
/** Structural pairing lookup (legacy compatibility). */
interface PairingAccess {
    isPairedDevice(request: IncomingMessage): boolean;
}
/** Structural official host connection admission lookup (`admit`). */
interface ConnectionAdmitAccess {
    admit(request: IncomingMessage): {
        readonly peer?: unknown;
        readonly rejection?: unknown;
    };
}
/**
 * Structural host-context shape: shared sources carry no @deepseek-ai
 * dependency (the shared package must typecheck standalone), so the fence
 * reads only the members it needs; cordis Context satisfies this.
 * ctx.get is optional on the test harness; production Context always has it.
 */
interface LookupCtx {
    get?(name: string, strict?: boolean): unknown;
    connection?: ConnectionAdmitAccess;
    remoteWebUiPairing?: PairingAccess;
}
/**
 * Whether this request may enter the plugin's host routes.
 * @param ctx - host context; may expose `connection` or legacy `remoteWebUiPairing`.
 * @param request - the incoming HTTP request.
 * @returns true for loopback, an official host-admitted connection, or a paired-device cookie.
 */
export declare function isPairedOrLoopbackAllowed(ctx: LookupCtx, request: IncomingMessage): boolean;
export {};
//# sourceMappingURL=pair-access.d.ts.map