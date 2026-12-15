/** Activation can diagnose unsupported hosts only if the host loads the bundle. */
import fs from 'node:fs';
import semver from 'semver';
import { runtimeVersion } from './runtime-version.js';
/** One read per module; null disables the check when the manifest is unavailable. */
let cache;
export function declaredHostRange() {
    if (cache === undefined) {
        cache = null;
        try {
            const manifest = JSON.parse(fs.readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'));
            const range = manifest.engines?.dsh;
            if (typeof range === 'string')
                cache = range;
        }
        catch { /* An unreadable manifest disables the check rather than guessing a range. */ }
    }
    return cache ?? undefined;
}
/** Compatibility helper for callers asking only for the first lower bound. */
export function declaredHostFloor() {
    return />=\s*(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/u.exec(declaredHostRange() ?? '')?.[1];
}
/** A precedence comparison alone cannot establish host compatibility. */
export function versionBelowFloor(actual, floor) {
    return semver.valid(actual) !== null && semver.valid(floor) !== null && semver.lt(actual, floor);
}
/** Match DSH preflight, but never refuse a host whose version cannot be established. */
export async function assertHostFloor(ctx) {
    const range = declaredHostRange();
    if (range === undefined)
        return;
    const { runtimeVersion: version } = await runtimeVersion(ctx);
    if (semver.valid(version) === null)
        return;
    if (!semver.satisfies(version, range, { includePrerelease: true })) {
        throw new Error(`The running host reports DSH ${version}, outside the supported range ${range} (package.json engines.dsh). The host may skip this bundle before activation. Use a compatible host or dsh-ops build.`);
    }
}
