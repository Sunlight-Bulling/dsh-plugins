/**
 * Validate one wire choice.
 *
 * The page may only pick a route: a provider and a model id, both bounded, both
 * ordinary host strings. Anything else is refused by name so a malformed request
 * cannot reach the model call.
 * @param value - the wire value.
 * @returns the parsed choice.
 */
export function parseWizardChoice(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        throw new Error('Expected a wizard choice object');
    const record = value;
    for (const key of Object.keys(record)) {
        if (key !== 'provider' && key !== 'model')
            throw new Error('Unexpected wizard choice key ' + JSON.stringify(key));
    }
    const field = (name) => {
        const raw = record[name];
        if (typeof raw !== 'string' || raw.trim() === '')
            throw new Error('A wizard choice needs a non-empty ' + name);
        if (raw.length > 200)
            throw new Error('The wizard ' + name + ' is too long');
        return raw;
    };
    return { provider: field('provider'), model: field('model') };
}
/** The dropdown key of one route; the page echoes it back unchanged. */
export function wizardKey(provider, model) { return provider + '\u0000' + model; }
