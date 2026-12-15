import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * The catalog wizard card.
 *
 * One dropdown of routes the host offers, one button that spends the operator's model
 * quota, and one line reporting what happened. Everything it shows comes from the host
 * call: the card never guesses a model id, a path or a result.
 *
 * @module dsh-ops/client/wizard
 */
import { useCallback, useEffect, useRef, useState } from 'react';
/** One sentence per outcome; a failure keeps the host's own words. */
function resultText(value, t) {
    if (value.status === 'written')
        return `${t('wizardWritten')} ${value.file ?? ''}`.trim();
    if (value.status === 'unchanged')
        return t('wizardUnchanged');
    if (value.status === 'unavailable')
        return `${t('wizardFailed')} ${value.message}`;
    return `${t('wizardFailed')} ${value.message}`;
}
/** The card itself: list routes, run one, report. */
export function WizardCard({ api, t }) {
    // A run outlives the card whenever the page is left mid-call; a state write after the
    // unmount is at best wasted and at worst a React warning, so every write checks first.
    const mounted = useRef(true);
    useEffect(() => () => { mounted.current = false; }, []);
    const [catalog, setCatalog] = useState();
    const [choice, setChoice] = useState('');
    const [busy, setBusy] = useState(false);
    const [note, setNote] = useState();
    // One read of the host's state, reused by the mount and by every finished run: after a
    // run the row may have been configured for the first time, so the snapshot the card
    // renders must come from the host again rather than from its own optimism.
    const load = useCallback(async (live) => {
        try {
            const answer = await api.wizardModels();
            if (!live())
                return;
            if (!answer.ok) {
                setNote({ ok: false, text: answer.error.message });
                return;
            }
            setCatalog(answer.value);
            setChoice(current => current === '' ? answer.value.selected ?? '' : current);
        }
        catch (error) {
            if (live())
                setNote({ ok: false, text: error instanceof Error ? error.message : String(error) });
        }
    }, [api]);
    useEffect(() => {
        let live = true;
        void load(() => live);
        return () => { live = false; };
    }, [load]);
    const run = async () => {
        const model = catalog?.models.find(entry => entry.key === choice);
        if (model === undefined || busy)
            return;
        setBusy(true);
        setNote(undefined);
        try {
            const answer = await api.wizardRun({ provider: model.provider, model: model.model });
            if (!mounted.current)
                return;
            if (!answer.ok) {
                setNote({ ok: false, text: answer.error.message });
                return;
            }
            const value = answer.value;
            // One sentence, one verdict. A failure that also refused some entries must stay a
            // failure: appending the refusal count must not repaint it as a success.
            const refused = value.discarded?.length ?? 0;
            setNote({
                ok: value.status === 'written' || value.status === 'unchanged',
                text: resultText(value, t) + (refused === 0 ? '' : ' · ' + t('wizardDiscarded', { count: String(refused) })),
            });
            void load(() => mounted.current);
        }
        catch (error) {
            if (mounted.current)
                setNote({ ok: false, text: error instanceof Error ? error.message : String(error) });
        }
        finally {
            if (mounted.current)
                setBusy(false);
        }
    };
    const models = catalog?.models ?? [];
    return _jsx("section", { className: "ops-detail", "aria-label": t('wizardTitle'), children: _jsxs("div", { className: "ops-status-card", children: [_jsxs("div", { className: "ops-detail-head", children: [_jsx("h3", { className: "ops-detail-title", children: t('wizardTitle') }), catalog?.target !== undefined && _jsx("span", { className: "ops-detail-metric", children: catalog.target })] }), _jsx("p", { className: "ops-field-hint", children: t('wizardHint') }), catalog?.problem !== undefined && _jsx("p", { className: "ops-field-error", role: "status", children: catalog.problem }), catalog !== undefined && catalog.problem === undefined && catalog.target === undefined
                    && _jsx("p", { className: "ops-note", children: t('wizardTargetUnset') }), _jsxs("label", { className: "ops-field", children: [_jsx("span", { className: "ops-field-label", children: t('wizardModel') }), _jsxs("select", { className: "ops-input", "aria-label": t('wizardModel'), value: choice, disabled: busy || models.length === 0, onChange: event => setChoice(event.target.value), children: [models.length === 0 && _jsx("option", { value: "", children: t('wizardNoModels') }), models.map(model => _jsx("option", { value: model.key, children: model.label }, model.key))] })] }), catalog?.note !== undefined && _jsx("p", { className: "ops-field-hint", children: catalog.note }), _jsx("div", { className: "ops-actions", children: _jsx("button", { type: "button", className: "ops-small", disabled: busy || choice === '' || catalog?.problem !== undefined, onClick: () => { void run(); }, children: busy ? t('wizardBusy') : t('wizardRun') }) }), note !== undefined && _jsx("p", { className: note.ok ? 'ops-note' : 'ops-field-error', role: "status", children: note.text })] }) });
}
