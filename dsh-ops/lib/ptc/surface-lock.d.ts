/**
 * Agent-scope surface lock.
 *
 * The compact directory preset publishes `run_code` plus two directory APIs and
 * expects every other tool to be *selected* before the model sees it. That only
 * holds if the profile's own plugins cannot leak their tools into the SDK: a
 * profile with web/search/office plugins otherwise ships every schema to the model
 * on every step, which is exactly the cost the directory exists to remove.
 *
 * The lock therefore takes a keep list, not a deny list: every restrictable name is
 * hidden unless it is one the row may show. Four kinds survive — the APIs this
 * package published (any `ops_` name), the host tools the compact preset keeps for
 * itself (`LOCK_ALWAYS_VISIBLE`), the official tools the preset does not replace
 * (`LOCK_OFFICIAL_TOOLS`), and the host targets a selection has mounted. Everything
 * else is another plugin's tool, and hiding it is the point: the model reads one
 * directory line and selects what it needs. A third-party plugin therefore has no
 * surface at all until a catalog entry describes its tool, which is deliberate.
 *
 * Two properties matter for correctness:
 * - Only *inherited* names are restrictable. Tools registered in the agent's own
 *   layer (the PTC transport `run_code`) are exempt, and `restrict` refuses to
 *   name `run_code` at all, so the transport can never be locked out by mistake.
 * - A failed restriction must never take the row down: the lock degrades to "no
 *   lock" with one warning instead of throwing into apply.
 *
 * @module dsh-ops/ptc/surface-lock
 */
import type { Agent } from '../adapter/dsh/types.js';
export declare function hostToolKnown(tools: unknown, agent: Agent, name: string): boolean;
/** Live lock for one agent scope. */
export interface SurfaceLock {
    /** Re-read the registry and the keep list; installs, replaces or lifts the filter. */
    refresh(): void;
    /** Lift the filter and stop tracking. */
    dispose(): void;
}
/** One warning sink; the caller owns the logger and the message prefix. */
export type LockWarn = (message: string) => void;
/** One informational sink, called once per installed filter with the names it hid. */
export type LockReport = (hidden: readonly string[]) => void;
/**
 * Keep the compact preset's delegation tools visible.
 *
 * These are the host tools the compact preset deliberately retains (#1139). They
 * belong to the preset, not to the profile, so they must survive a lockdown that
 * only targets profile-level plugins. The list is explicit rather than derived:
 * the host exposes no mapping from preset rows to tool names, and guessing one is
 * how #1139 happened.
 */
export declare const LOCK_ALWAYS_VISIBLE: readonly string[];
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
export declare const LOCK_OFFICIAL_TOOLS: readonly string[];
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
export declare function mountSurfaceLock(agent: Agent, keep: () => Iterable<string>, warn: LockWarn, report?: LockReport): SurfaceLock;
