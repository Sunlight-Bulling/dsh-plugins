import { toolNameView } from '../adapter/dsh/tools-compat.js';
import { TOOL_PREFIX } from '../policy.js';
export function hostToolKnown(tools, agent, name) {
    try {
        return toolNameView(tools, agent)?.known?.has(name) === true;
    }
    catch {
        return false;
    }
}
/** The host's reserved PTC presentation transport; `restrict` refuses to name it. */
const RESERVED = 'run_code';
/**
 * Keep the compact preset's delegation tools visible.
 *
 * These are the host tools the compact preset deliberately retains (#1139). They
 * belong to the preset, not to the profile, so they must survive a lockdown that
 * only targets profile-level plugins. The list is explicit rather than derived:
 * the host exposes no mapping from preset rows to tool names, and guessing one is
 * how #1139 happened.
 */
export const LOCK_ALWAYS_VISIBLE = ['subagent', 'subagent_fork', 'subagent-control'];
/**
 * The official host tools the compact preset does not replace.
 *
 * `ops-ptc` mounts no replacement controller, so these keep their native
 * definitions while the row is active: the whole point of typed discovery is that
 * the *package's* interfaces do not ship until selected, not that the host's own
 * file tools disappear. The list is explicit for the same reason as
 * `LOCK_ALWAYS_VISIBLE`: the host exposes no "is this an official row" predicate, and
 * a wrong guess here removes the model's ability to touch a file at all.
 */
export const LOCK_OFFICIAL_TOOLS = Object.freeze(['edit', 'glob', 'grep', 'read', 'read_image', 'write']);
/**
 * Mount a surface lock on one agent scope.
 *
 * `keep` is re-read on every refresh, so a selection that commits at a step boundary
 * reveals its tool on the next step and a withdrawn selection hides it again.
 *
 * @param agent - the agent whose scope is restricted.
 * @param keep - names that must stay visible, re-read on every refresh.
 * @param warn - receives a one-line reason when the lock cannot be installed.
 * @param report - receives the hidden names once per installed or replaced filter.
 * @returns the live lock; disposing it lifts the restriction.
 */
export function mountSurfaceLock(agent, keep, warn, report) {
    let lift;
    let installed;
    let disposed = false;
    let lastNotice;
    const notice = (reason) => {
        if (lastNotice !== reason)
            warn(`dsh-ops: PTC surface lock ${reason}`);
        lastNotice = reason;
    };
    const release = () => {
        try {
            lift?.();
        }
        catch {
            notice('cleanup failed, previous restriction may remain active');
            return false;
        }
        lift = undefined;
        installed = undefined;
        return true;
    };
    // `tools.restrict()` and the disposer it returns both announce a registry change
    // synchronously, so a listener that refreshes on that event re-enters this function
    // before `lift` and `installed` are updated. Without a guard that is unbounded
    // recursion: each pass disposes and attempts the same restriction again. A change
    // raised by our own install is not news, but one raised while we were deriving is,
    // so a suppressed call sets `again` and the loop re-derives once.
    let applying = false;
    let again = false;
    const apply = () => {
        if (disposed || agent.ctx === undefined)
            return;
        if (applying) {
            again = true;
            return;
        }
        applying = true;
        try {
            do {
                again = false;
                derive();
            } while (again && !disposed);
            // A listener may dispose the lock from inside `restrict()`. The filter installed
            // by that very call would otherwise outlive the lock and stay on the surface.
            if (disposed && lift !== undefined)
                release();
        }
        finally {
            applying = false;
        }
    };
    const derive = () => {
        if (disposed || agent.ctx === undefined)
            return;
        // `agent.ctx` does not declare the `tools` injection, and reading `ctx.tools`
        // there throws; `ctx.get` resolves the service while the proxy still binds the
        // caller's scope, which is what makes the restriction land on the agent layer.
        const tools = agent.ctx.get?.('tools');
        if (typeof tools?.restrict !== 'function')
            return notice('unavailable (missing tools.restrict)');
        let restrictable;
        try {
            restrictable = toolNameView(tools, agent)?.restrictable;
        }
        catch {
            return notice('unavailable (registry name lookup failed)');
        }
        if (!restrictable)
            return notice('unavailable (missing tools.view and tools.names)');
        const visible = new Set([...LOCK_ALWAYS_VISIBLE, ...LOCK_OFFICIAL_TOOLS, ...keep()]);
        visible.delete(RESERVED);
        const deny = [...restrictable]
            .filter(name => name !== RESERVED && !name.startsWith(TOOL_PREFIX) && !visible.has(name))
            .sort();
        const signature = deny.join('\u0000');
        if (installed === signature) {
            lastNotice = undefined;
            return;
        }
        if (!release() || disposed)
            return;
        if (deny.length === 0)
            return notice('idle (no inherited tools to hide)');
        lastNotice = undefined;
        try {
            lift = tools.restrict({ deny });
            installed = signature;
            report?.(deny);
        }
        catch (error) {
            warn('dsh-ops: PTC surface lock was not installed (' + (error instanceof Error ? error.message : String(error)) + '); every profile tool stays visible');
        }
    };
    apply();
    return {
        refresh: apply,
        dispose() {
            disposed = true;
            if (!applying)
                release();
        },
    };
}
