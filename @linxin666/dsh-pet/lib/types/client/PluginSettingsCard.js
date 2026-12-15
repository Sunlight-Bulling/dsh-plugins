import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { RangeBubble } from "./RangeBubble.js";
import { SegmentGroup } from "./SegmentGroup.js";
import css from './settings-card.module.css';
export const CARD_COPY_KEYS = [
    'settings.collapse',
    'settings.expand',
    'settings.notExposed',
    'settings.readOnly',
    'settings.saveFailed',
];
const CardApply = createContext(null);
const BODY_MOTION_MS = 180;
export function PluginSettingsCard(props) {
    const [open, setOpen] = useState(props.defaultOpen ?? true);
    const { state, alwaysOpen } = props;
    const expanded = alwaysOpen === true || open;
    const [bodyPhase, setBodyPhase] = useState(expanded ? 'shown' : 'hidden');
    const bodyRef = useRef(null);
    useLayoutEffect(() => {
        if (expanded) {
            if (bodyPhase === 'hidden')
                setBodyPhase('collapsed');
            else if (bodyPhase === 'collapsed') {
                const node = bodyRef.current;
                if (node !== null)
                    void node.offsetHeight;
                setBodyPhase('entering');
            }
            else if (bodyPhase === 'closing')
                setBodyPhase('entering');
            return;
        }
        if (bodyPhase === 'collapsed')
            setBodyPhase('hidden');
        else if (bodyPhase === 'entering' || bodyPhase === 'shown')
            setBodyPhase('closing');
    }, [expanded, bodyPhase]);
    useEffect(() => {
        if (bodyPhase !== 'entering' && bodyPhase !== 'closing')
            return;
        const timer = setTimeout(() => {
            setBodyPhase(bodyPhase === 'entering' ? 'shown' : 'hidden');
        }, BODY_MOTION_MS);
        return () => { clearTimeout(timer); };
    }, [bodyPhase]);
    if (!state.available)
        return null;
    const title = props.t(props.titleKey);
    const description = props.t(props.descriptionKey);
    const descriptionTitle = props.descriptionTitleKey === undefined ? description : props.t(props.descriptionTitleKey);
    const baseClass = expanded ? `${css.cardOpen} ${css.card}` : css.card;
    const cardClass = props.density === 'nested' ? `${baseClass} ${css.cardNested}` : baseClass;
    const bodyRegion = (content) => bodyPhase === 'hidden'
        ? null
        : (_jsx("div", { className: css.disclosure, "data-state": bodyPhase, ref: bodyRef, children: _jsx("div", { className: css.body, children: content }) }));
    const header = alwaysOpen === true
        ? (_jsxs("div", { className: css.headerStatic, children: [props.icon !== undefined ? _jsx("span", { className: css.mark, "aria-hidden": "true", children: props.icon }) : null, _jsxs("span", { className: css.headText, children: [_jsx("span", { className: css.name, id: props.titleId, title: title, children: title }), _jsx("span", { className: css.description, title: descriptionTitle, children: props.descriptionNode ?? description })] }), props.headerAction !== undefined ? _jsx("span", { className: css.headerAction, children: props.headerAction }) : null] }))
        : (_jsxs("button", { type: "button", className: css.header, "aria-expanded": open, "aria-label": `${props.t(open ? 'settings.collapse' : 'settings.expand')}: ${title}`, onClick: () => { setOpen(!open); }, children: [props.icon !== undefined ? _jsx("span", { className: css.mark, "aria-hidden": "true", children: props.icon }) : null, _jsxs("span", { className: css.headText, children: [_jsx("span", { className: css.name, id: props.titleId, title: title, children: title }), _jsx("span", { className: css.description, title: descriptionTitle, children: props.descriptionNode ?? description })] }), props.headerAction !== undefined ? _jsx("span", { className: css.headerAction, children: props.headerAction }) : null, _jsx("svg", { width: "14", height: "14", viewBox: "0 0 14 14", fill: "none", xmlns: "http://www.w3.org/2000/svg", className: open ? `${css.chevron} ${css.chevronOpen}` : css.chevron, children: _jsx("path", { d: "M11.8486 5.5L11.4238 5.92383L8.69727 8.65137C8.44157 8.90706 8.21562 9.13382 8.01172 9.29785C7.79912 9.46883 7.55595 9.61756 7.25 9.66602C7.08435 9.69222 6.91565 9.69222 6.75 9.66602C6.44405 9.61756 6.20088 9.46883 5.98828 9.29785C5.78438 9.13382 5.55843 8.90706 5.30273 8.65137L2.57617 5.92383L2.15137 5.5L3 4.65137L3.42383 5.07617L6.15137 7.80273C6.42595 8.07732 6.59876 8.24849 6.74023 8.3623C6.87291 8.46904 6.92272 8.47813 6.9375 8.48047C6.97895 8.48703 7.02105 8.48703 7.0625 8.48047C7.07728 8.47813 7.12709 8.46904 7.25977 8.3623C7.40124 8.24849 7.57405 8.07732 7.84863 7.80273L10.5762 5.07617L11 4.65137L11.8486 5.5Z", fill: "currentColor" }) })] }));
    if (!state.exposed && props.renderChildrenWhenNotExposed !== true) {
        const showNotice = props.hideNotExposedNotice !== true;
        return (_jsxs("li", { className: cardClass, children: [header, bodyRegion(showNotice ? _jsx("p", { className: css.notExposed, role: "status", children: props.t('settings.notExposed') }) : null)] }));
    }
    const bodyVisible = props.headerOnly !== true;
    return (_jsxs("li", { className: cardClass, children: [header, bodyVisible
                ? bodyRegion(_jsxs(_Fragment, { children: [!state.writable ? _jsx("p", { className: css.readOnly, role: "status", children: props.t('settings.readOnly') }) : null, _jsx(CardApply.Provider, { value: { commit: props.onSave, revert: props.onDiscard }, children: props.children }), props.hideFooter !== true && state.failed
                            ? (_jsxs("p", { className: css.failed, role: "status", children: [props.t('settings.saveFailed'), state.failedReason ? ' - ' + state.failedReason : ''] }))
                            : null] }))
                : null] }));
}
export function ValueField(props) {
    const apply = useContext(CardApply);
    const onKeyDown = (event) => {
        if (apply === null || (event.key !== 'Enter' && event.key !== 'Escape'))
            return;
        event.preventDefault();
        if (event.key === 'Enter')
            apply.commit();
        else
            apply.revert();
        event.currentTarget.blur();
    };
    const input = (_jsx("input", { id: props.id, className: props.invalid ? css.inputInvalid : css.input, type: "text", ...props.numeric === true ? { inputMode: 'numeric' } : {}, ...props.invalid ? { 'aria-invalid': true } : {}, value: props.text, placeholder: props.placeholder ?? '', disabled: props.disabled, onChange: (event) => { props.onEdit(event.target.value); }, onKeyDown: onKeyDown, onBlur: () => { apply?.commit(); } }));
    const { range } = props;
    const typed = Number(props.text);
    return (_jsxs("div", { className: css.field, children: [_jsxs("div", { className: css.head, children: [_jsx("label", { className: css.label, htmlFor: props.id, children: props.label }), props.overridden
                        ? (_jsxs("span", { className: css.badges, children: [_jsx("span", { className: css.badge, children: props.overriddenLabel }), _jsx("button", { type: "button", className: css.reset, disabled: props.disabled, onClick: props.onReset, children: props.resetLabel })] }))
                        : null] }), range === undefined
                ? input
                : (_jsx(RangeBubble, { min: range.min, max: range.max, step: range.step, value: props.text.trim() === '' || Number.isNaN(typed) ? range.min : typed, label: `${props.label} ${range.min}–${range.max}`, disabled: props.disabled, onInput: (value) => { props.onEdit(String(value)); }, onCommit: (value) => {
                        props.onEdit(String(value));
                        apply?.commit();
                    }, children: input })), _jsx("p", { className: props.invalid ? css.invalid : css.hint, title: props.hintTitle, children: props.invalid ? props.invalidLabel : props.hint })] }));
}
const NON_SKIN_BODY_MARKERS = new Set(['dshSkinCenter', 'dshSidebarCollapsed']);
function isSkinActive() {
    const datasetList = Object.keys(document.body.dataset);
    const isActive = datasetList.some(key => key.startsWith('dsh') && !NON_SKIN_BODY_MARKERS.has(key));
    return isActive;
}
const SELECT_CLOSE_MS = 100;
export function SelectField(props) {
    const { id, options, value } = props;
    const [open, setOpen] = useState(false);
    const [closing, setClosing] = useState(false);
    const [phase, setPhase] = useState('initial');
    const [activeIndex, setActiveIndex] = useState(0);
    const closeTimer = useRef(undefined);
    const wrapRef = useRef(null);
    const popupRef = useRef(null);
    const currentIndex = () => {
        const index = options.findIndex(option => option.value === value);
        return index >= 0 ? index : 0;
    };
    const close = useCallback(() => {
        if (closeTimer.current !== undefined)
            clearTimeout(closeTimer.current);
        setClosing(true);
        closeTimer.current = setTimeout(() => {
            setClosing(false);
            setOpen(false);
        }, SELECT_CLOSE_MS);
    }, []);
    const openPopup = () => {
        if (closeTimer.current !== undefined)
            clearTimeout(closeTimer.current);
        setActiveIndex(currentIndex());
        setPhase('initial');
        setClosing(false);
        setOpen(true);
    };
    const commit = (index) => {
        const option = options[index];
        if (option)
            props.onEdit(option.value);
        close();
    };
    const onTriggerClick = () => {
        if (props.disabled)
            return;
        if (open && !closing)
            close();
        else
            openPopup();
    };
    const onKeyDown = (event) => {
        if (props.disabled)
            return;
        const count = options.length;
        switch (event.key) {
            case 'ArrowDown':
            case 'ArrowUp':
            case 'Enter':
            case ' ':
                event.preventDefault();
                if (!open) {
                    openPopup();
                }
                else if (!closing) {
                    if (event.key === 'ArrowDown')
                        setActiveIndex(index => (index + 1) % count);
                    else if (event.key === 'ArrowUp')
                        setActiveIndex(index => (index - 1 + count) % count);
                    else
                        commit(activeIndex);
                }
                break;
            case 'Escape':
                if (open) {
                    event.preventDefault();
                    event.stopPropagation();
                    close();
                }
                break;
            case 'Tab':
                if (open)
                    close();
                break;
        }
    };
    useEffect(() => () => {
        if (closeTimer.current !== undefined)
            clearTimeout(closeTimer.current);
    }, []);
    useLayoutEffect(() => {
        if (open && !closing && phase === 'initial') {
            void popupRef.current?.offsetHeight;
            setPhase('open');
        }
    }, [open, closing, phase]);
    useEffect(() => {
        if (!open)
            return;
        const onPointerDown = (event) => {
            const target = event.target;
            if (target instanceof Node && !wrapRef.current?.contains(target))
                close();
        };
        document.addEventListener('pointerdown', onPointerDown);
        return () => document.removeEventListener('pointerdown', onPointerDown);
    }, [open, close]);
    useEffect(() => {
        if (props.disabled && open)
            close();
    }, [props.disabled, open, close]);
    if (isSkinActive()) {
        return (_jsx("select", { id: id, className: css.select, value: value, disabled: props.disabled, onChange: (event) => { props.onEdit(event.target.value); }, children: options.map(option => (_jsx("option", { value: option.value, children: option.label }, option.value))) }));
    }
    const label = options.find(option => option.value === value)?.label ?? '';
    const popupClass = closing
        ? `${css.selectPopup} ${css.selectPopupClose}`
        : phase === 'open'
            ? `${css.selectPopup} ${css.selectPopupOpen}`
            : css.selectPopup;
    return (_jsxs("div", { className: css.selectWrap, ref: wrapRef, children: [_jsxs("button", { type: "button", id: id, className: `${css.select} ${css.selectButton}`, disabled: props.disabled, "aria-haspopup": "listbox", "aria-expanded": open, "aria-activedescendant": open ? `${id}-o${activeIndex}` : undefined, "aria-invalid": props.invalid || undefined, onClick: onTriggerClick, onKeyDown: onKeyDown, children: [_jsx("span", { className: css.selectLabel, children: label }), _jsx("svg", { width: "14", height: "14", viewBox: "0 0 14 14", fill: "none", xmlns: "http://www.w3.org/2000/svg", className: open ? `${css.selectChevron} ${css.selectChevronOpen}` : css.selectChevron, "aria-hidden": "true", children: _jsx("path", { d: "M11.8486 5.5L11.4238 5.92383L8.69727 8.65137C8.44157 8.90706 8.21562 9.13382 8.01172 9.29785C7.79912 9.46883 7.55595 9.61756 7.25 9.66602C7.08435 9.69222 6.91565 9.69222 6.75 9.66602C6.44405 9.61756 6.20088 9.46883 5.98828 9.29785C5.78438 9.13382 5.55843 8.90706 5.30273 8.65137L2.57617 5.92383L2.15137 5.5L3 4.65137L3.42383 5.07617L6.15137 7.80273C6.42595 8.07732 6.59876 8.24849 6.74023 8.3623C6.87291 8.46904 6.92272 8.47813 6.9375 8.48047C6.97895 8.48703 7.02105 8.48703 7.0625 8.48047C7.07728 8.47813 7.12709 8.46904 7.25977 8.3623C7.40124 8.24849 7.57405 8.07732 7.84863 7.80273L10.5762 5.07617L11 4.65137L11.8486 5.5Z", fill: "currentColor" }) })] }), open
                ? (_jsx("div", { className: popupClass, role: "listbox", ref: popupRef, children: options.map((option, index) => (_jsx("div", { id: `${id}-o${index}`, role: "option", "aria-selected": option.value === value, className: `${css.selectOption}${option.value === value ? ` ${css.selectOptionSelected}` : ''}${index === activeIndex && !closing ? ` ${css.selectOptionActive}` : ''}`, onClick: () => { commit(index); }, children: option.label }, option.value))) }))
                : null] }));
}
export function SegmentField(props) {
    return (_jsx(SegmentGroup, { id: props.id, role: "group", "aria-label": props.label, "aria-invalid": props.invalid || undefined, children: props.options.map((option, index) => {
            const active = option.value === props.value;
            return (_jsx("button", { type: "button", className: css.segment, "aria-pressed": active, disabled: props.disabled, "data-active": active ? '' : undefined, "data-segment-index": index, onClick: () => {
                    if (!active)
                        props.onEdit(option.value);
                }, children: option.label }, option.value));
        }) }));
}
export function BooleanField(props) {
    const segmented = props.presentation !== 'select';
    return (_jsxs("div", { className: css.field, children: [_jsxs("div", { className: css.head, children: [segmented
                        ? _jsx("span", { className: css.label, children: props.label })
                        : _jsx("label", { className: css.label, htmlFor: props.id, children: props.label }), props.overridden
                        ? (_jsxs("span", { className: css.badges, children: [_jsx("span", { className: css.badge, children: props.overriddenLabel }), _jsx("button", { type: "button", className: css.reset, disabled: props.disabled, onClick: props.onReset, children: props.resetLabel })] }))
                        : null] }), segmented
                ? (_jsx(SegmentField, { id: props.id, label: props.label, options: [
                        { value: '', label: props.inheritLabel },
                        { value: 'true', label: props.onLabel },
                        { value: 'false', label: props.offLabel },
                    ], value: props.text, disabled: props.disabled, invalid: props.invalid, onEdit: props.onEdit }))
                : (_jsx(SelectField, { id: props.id, options: [
                        { value: '', label: props.inheritLabel },
                        { value: 'true', label: props.onLabel },
                        { value: 'false', label: props.offLabel },
                    ], value: props.text, disabled: props.disabled, invalid: props.invalid, onEdit: props.onEdit })), _jsx("p", { className: css.hint, title: props.hintTitle, children: props.hint })] }));
}
export function ChoiceField(props) {
    const segmented = props.presentation === 'segment';
    const options = [{ value: '', label: props.inheritLabel }, ...props.choices];
    return (_jsxs("div", { className: css.field, children: [_jsxs("div", { className: css.head, children: [segmented
                        ? _jsx("span", { className: css.label, children: props.label })
                        : _jsx("label", { className: css.label, htmlFor: props.id, children: props.label }), props.overridden
                        ? (_jsxs("span", { className: css.badges, children: [_jsx("span", { className: css.badge, children: props.overriddenLabel }), _jsx("button", { type: "button", className: css.reset, disabled: props.disabled, onClick: props.onReset, children: props.resetLabel })] }))
                        : null] }), segmented
                ? (_jsx(SegmentField, { id: props.id, label: props.label, options: options, value: props.text, disabled: props.disabled, invalid: props.invalid, onEdit: props.onEdit }))
                : (_jsx(SelectField, { id: props.id, options: options, value: props.text, disabled: props.disabled, invalid: props.invalid, onEdit: props.onEdit })), _jsx("p", { className: props.invalid ? css.invalid : css.hint, title: props.hintTitle, children: props.invalid ? props.invalidLabel : props.hint })] }));
}
export function ToggleSwitch(props) {
    const [moved, setMoved] = useState(false);
    return (_jsx("button", { type: "button", className: css.toggle, role: "switch", "aria-checked": props.checked, "aria-labelledby": props.labelledBy, "aria-label": props.labelledBy === undefined ? props.ariaLabel : undefined, disabled: props.disabled, "data-moved": moved ? '' : undefined, onClick: () => {
            setMoved(true);
            props.onChange(!props.checked);
        }, children: _jsx("span", { className: css.toggleTrack, children: _jsx("span", { className: css.toggleThumb }) }) }));
}
