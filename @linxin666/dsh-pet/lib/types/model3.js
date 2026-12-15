import { safeManifestPath } from "./manifest-v2.js";
export function collectModel3References(model3) {
    const errors = [];
    if (typeof model3 !== 'object' || model3 === null) {
        return { references: [], errors: ['model3.json is not an object'] };
    }
    const fileReferences = model3.FileReferences;
    if (typeof fileReferences !== 'object' || fileReferences === null) {
        return { references: [], errors: ['model3.json has no FileReferences'] };
    }
    const refs = fileReferences;
    const collected = new Set();
    const push = (raw, field) => {
        const safe = safeManifestPath(raw);
        if (safe === undefined) {
            errors.push(field + ' is not a safe relative path: ' + JSON.stringify(String(raw)));
            return;
        }
        collected.add(safe);
    };
    if (refs.Moc !== undefined)
        push(refs.Moc, 'FileReferences.Moc');
    if (Array.isArray(refs.Textures)) {
        refs.Textures.forEach((texture, index) => push(texture, 'FileReferences.Textures[' + index + ']'));
    }
    for (const scalar of ['Physics', 'Pose', 'DisplayInfo', 'UserData']) {
        if (refs[scalar] !== undefined)
            push(refs[scalar], 'FileReferences.' + scalar);
    }
    if (Array.isArray(refs.Expressions)) {
        refs.Expressions.forEach((expression, index) => {
            const file = typeof expression === 'object' && expression !== null
                ? expression.File
                : undefined;
            if (file !== undefined)
                push(file, 'FileReferences.Expressions[' + index + '].File');
        });
    }
    if (typeof refs.Motions === 'object' && refs.Motions !== null) {
        for (const [group, motions] of Object.entries(refs.Motions)) {
            if (!Array.isArray(motions)) {
                errors.push('FileReferences.Motions.' + group + ' is not an array');
                continue;
            }
            motions.forEach((motion, index) => {
                const file = typeof motion === 'object' && motion !== null
                    ? motion.File
                    : undefined;
                if (file !== undefined)
                    push(file, 'FileReferences.Motions.' + group + '[' + index + '].File');
            });
        }
    }
    return { references: [...collected].sort(), errors };
}
export function model3MotionGroups(model3) {
    if (typeof model3 !== 'object' || model3 === null)
        return [];
    const fileReferences = model3.FileReferences;
    if (typeof fileReferences !== 'object' || fileReferences === null)
        return [];
    const motions = fileReferences.Motions;
    if (typeof motions !== 'object' || motions === null)
        return [];
    return Object.keys(motions).sort();
}
export function model3HitAreas(model3) {
    if (typeof model3 !== 'object' || model3 === null)
        return [];
    const hitAreas = model3.HitAreas;
    if (!Array.isArray(hitAreas))
        return [];
    return hitAreas
        .map(area => typeof area === 'object' && area !== null ? area.Name : undefined)
        .filter((name) => typeof name === 'string')
        .sort();
}
