/** The one first-round disclosure plan; publication and diagnostics read the same derivation. */
import { PTC_RESIDENT_TOOLS } from '../capabilities/registry.js';
/**
 * Derive the disclosure plan one PTC row publishes.
 *
 * D3 (#987) defined the tiers; D4 (#988) makes the diagnostics read this same
 * derivation instead of guessing expected names, so a selectable-but-unselected
 * API (for example `result` on the on-demand tier) is never a publication gap.
 *
 * @param config - the row's parsed PTC slice.
 * @param resident - whether the consumer grants the resident surface (`residentTools`).
 * @param dynamic - whether the consumer grants progressive loading (`discovery`).
 * @returns the plan; every member of `firstRound` is visible this step, and
 *   `loader` is false exactly when no `load_sdk` is registered.
 */
export function disclosurePlan(config, resident, dynamic) {
    const full = config.disclosurePolicy === 'full';
    // A residentTools:false scope drops the resident surface entirely, including
    // alwaysLoaded (truth-table row 5); the tier itself survives.
    const residentSet = resident ? [...PTC_RESIDENT_TOOLS, ...config.alwaysLoaded] : [];
    // A loader-less scope can never select the allowed pool: registering it only lets
    // a host that renders registered definitions declare unreachable APIs. The full
    // tier is loader-less by design, so its pool must register.
    const selectable = dynamic === false && !full ? [] : [...config.allowedTools, 'result'];
    const loadable = [...new Set([...config.allowedTools, 'result'])];
    return {
        full,
        pool: [...new Set([...residentSet, ...selectable])],
        firstRound: [...new Set([...residentSet, ...(full ? selectable : [])])],
        loader: dynamic !== false && !full,
        loadable,
    };
}
