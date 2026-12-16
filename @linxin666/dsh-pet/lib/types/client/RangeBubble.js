import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import css from './settings-card.module.css';
const OPEN_DELAY_MS = 220;
const CLOSE_DELAY_MS = 200;
const BUBBLE_ROOM_PX = 64;
function scroller(node) {
    for (let parent = node.parentElement; parent !== null; parent = parent.parentElement) {
        const overflow = getComputedStyle(parent).overflowY;
        if (overflow === 'auto' || overflow === 'scroll')
            return parent;
    }
    return node.ownerDocument.documentElement;
}
export function RangeBubble(props) {
    const { min, max, step, disabled = false } = props;
    const [open, setOpen] = useState(false);
    const [side, setSide] = useState('above');
    const [live, setLive] = useState(null);
    const anchorRef = useRef(null);
    const timer = useRef(undefined);
    const hovered = useRef(false);
    const focused = useRef(false);
    const dragging = useRef(false);
    useEffect(() => () => { clearTimeout(timer.current); }, []);
    useEffect(() => {
        if (disabled) {
            clearTimeout(timer.current);
            setOpen(false);
        }
    }, [disabled]);
    const show = () => {
        const anchor = anchorRef.current;
        if (anchor !== null) {
            const room = anchor.getBoundingClientRect().top - scroller(anchor).getBoundingClientRect().top;
            setSide(room >= BUBBLE_ROOM_PX ? 'above' : 'below');
        }
        setOpen(true);
    };
    const schedule = () => {
        clearTimeout(timer.current);
        if (disabled)
            return;
        if (hovered.current || focused.current || dragging.current) {
            if (!open)
                timer.current = setTimeout(show, focused.current ? 0 : OPEN_DELAY_MS);
            return;
        }
        timer.current = setTimeout(() => { setOpen(false); }, CLOSE_DELAY_MS);
    };
    const commit = (value) => {
        dragging.current = false;
        setLive(null);
        props.onCommit(value);
        schedule();
    };
    const onChange = (event) => {
        const value = Number(event.target.value);
        setLive(value);
        props.onInput(value);
    };
    const onKeyUp = (event) => {
        if (live !== null)
            commit(live);
        if (event.key === 'Escape') {
            clearTimeout(timer.current);
            setOpen(false);
        }
    };
    const shown = live ?? Math.min(max, Math.max(min, props.value));
    return (_jsxs("div", { ref: anchorRef, className: css.rangeAnchor, onPointerEnter: () => { hovered.current = true; schedule(); }, onPointerLeave: () => { hovered.current = false; schedule(); }, onFocus: () => { focused.current = true; schedule(); }, onBlur: (event) => {
            if (event.currentTarget.contains(event.relatedTarget))
                return;
            focused.current = false;
            if (live !== null)
                commit(live);
            else
                schedule();
        }, children: [props.children, _jsxs("div", { className: css.rangeBubble, "data-open": open ? '' : undefined, "data-side": side, children: [_jsx("input", { type: "range", className: css.rangeSlider, min: min, max: max, step: step, value: shown, "aria-label": props.label, tabIndex: open ? 0 : -1, disabled: disabled, style: { '--range-fill': `${((shown - min) / (max - min)) * 100}%` }, onPointerDown: () => { dragging.current = true; }, onPointerUp: (event) => { commit(Number(event.currentTarget.value)); }, onPointerCancel: (event) => { commit(Number(event.currentTarget.value)); }, onChange: onChange, onKeyUp: onKeyUp }), _jsxs("span", { className: css.rangeEnds, "aria-hidden": "true", children: [_jsx("span", { children: min }), _jsx("span", { children: max })] })] })] }));
}
