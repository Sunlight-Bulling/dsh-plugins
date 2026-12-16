import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { bubbleScaleFor } from "../persist.js";
import { announcementFresh } from "../announce.js";
import { framePosition, rowOfTrack, scaledCellSize, trimTrack } from "./spritesheet.js";
import { createSequenceTimeline } from "./sequences.js";
import { animationForPhase } from "../state.js";
import styles from './pet.module.css';
function clampOffset(value, max) {
    return Math.max(0, Math.min(max, value));
}
function StatusOrnament(props) {
    const { decoration, phase } = props;
    const segment = decoration.phases[phase];
    const shown = segment !== undefined && segment !== 'hide';
    const segmentKey = segment !== undefined && segment !== 'hide' ? segment.from + ':' + segment.to : 'none';
    const spanRef = useRef(null);
    const scale = 18 / decoration.cell.height;
    const frameWidth = Math.round(decoration.cell.width * scale);
    const stripWidth = decoration.columns * frameWidth;
    const durationsKey = decoration.durations.join(',');
    useEffect(() => {
        if (segment === undefined || segment === 'hide')
            return;
        const el = spanRef.current;
        if (el === null)
            return;
        const position = (index) => (-index * frameWidth) + 'px 0px';
        const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
        el.style.backgroundPosition = position(segment.from);
        if (reduceMotion || segment.from === segment.to)
            return;
        let timer = 0;
        let index = segment.from;
        let elapsed = 0;
        let last = performance.now();
        const safeDuration = (frameIndex) => {
            const raw = decoration.durations[frameIndex];
            return typeof raw === 'number' && Number.isFinite(raw) && raw >= 1 ? raw : 120;
        };
        let cycleDuration = 0;
        for (let i = segment.from; i <= segment.to; i += 1)
            cycleDuration += safeDuration(i);
        const tick = () => {
            const now = performance.now();
            const delta = Math.max(0, now - last);
            last = now;
            elapsed += delta;
            if (decoration.loop && cycleDuration > 0 && elapsed >= cycleDuration) {
                elapsed %= cycleDuration;
            }
            let duration = safeDuration(index);
            if (elapsed >= duration) {
                while (elapsed >= duration) {
                    elapsed -= duration;
                    if (index < segment.to)
                        index += 1;
                    else if (decoration.loop)
                        index = segment.from;
                    else {
                        elapsed = 0;
                        break;
                    }
                    duration = safeDuration(index);
                }
                el.style.backgroundPosition = position(index);
            }
            if (!decoration.loop && index === segment.to)
                return;
            timer = window.setTimeout(tick, Math.max(1, duration - elapsed));
        };
        timer = window.setTimeout(tick, 0);
        return () => window.clearTimeout(timer);
    }, [shown, segmentKey, frameWidth, decoration.loop, durationsKey]);
    if (!shown)
        return null;
    return (_jsx("span", { ref: spanRef, "aria-hidden": "true", "data-dsh-pet-decoration": decoration.id, style: {
            display: 'inline-block',
            width: frameWidth,
            height: 18,
            marginRight: 6,
            verticalAlign: 'middle',
            flexShrink: 0,
            backgroundImage: 'url(' + decoration.entryUrl + ')',
            backgroundSize: stripWidth + 'px 18px',
            backgroundRepeat: 'no-repeat',
            backgroundPosition: '0px 0px',
        } }));
}
function UsageAnnouncementBubble(props) {
    const { announcement } = props;
    const tone = announcement.tone === 'low'
        ? styles.bubbleUsageLow
        : announcement.tone === 'warn'
            ? styles.bubbleUsageWarn
            : styles.bubbleUsageOk;
    return (_jsxs("div", { className: clsx(styles.bubble, styles.bubbleUsage, tone), role: "status", "aria-live": "polite", "data-dsh-pet-announcement": announcement.source, children: [_jsxs("span", { className: styles.bubbleUsageHead, children: [_jsx("span", { className: styles.bubbleUsageTitle, children: announcement.title }), (announcement.kind === 'balance' || announcement.kind === 'cost') && announcement.amount !== undefined && (_jsx("span", { className: styles.bubbleUsageValue, children: announcement.amount })), announcement.kind === 'plan' && announcement.percent !== undefined && (_jsx("span", { className: styles.bubbleUsageValue, children: Math.round(announcement.percent) + '%' }))] }), announcement.kind === 'plan' && announcement.percent !== undefined && (_jsx("span", { className: styles.bubbleUsageMeter, children: _jsx("span", { className: styles.bubbleUsageMeterFill, style: { width: Math.min(100, Math.max(0, announcement.percent)) + '%' } }) })), announcement.note !== undefined && (_jsx("span", { className: styles.bubbleUsageNote, children: announcement.note }))] }));
}
export function PetSprite(props) {
    const { snapshot, definition, display, feedback } = props;
    const spriteRef = useRef(null);
    const floatRef = useRef(null);
    const panelRef = useRef(null);
    const bubbleRef = useRef(null);
    const [imageReady, setImageReady] = useState(false);
    const [hovered, setHovered] = useState(false);
    const [stackPeek, setStackPeek] = useState(false);
    const [stackPinned, setStackPinned] = useState(false);
    const [renaming, setRenaming] = useState(false);
    const [panelAbove, setPanelAbove] = useState(false);
    const [panelLift, setPanelLift] = useState(0);
    const [nameDraft, setNameDraft] = useState('');
    const composingRef = useRef(false);
    const [dragPos, setDragPos] = useState(null);
    const dragRef = useRef(null);
    const hideTimerRef = useRef(null);
    const frameRef = useRef({
        track: null,
        index: 0,
        elapsed: 0,
    });
    const cell = definition.cell;
    const columns = definition.columns;
    const rows = definition.rows;
    const tracks = definition.tracks;
    const sequences = definition.sequences;
    const panel = definition.panel;
    const panelLabel = (slot, i18n) => panel?.labels?.[slot] ?? i18n;
    const englishUi = (props.lang ?? (typeof document === 'undefined' ? 'zh' : document.documentElement.lang))
        .toLowerCase()
        .startsWith('en');
    const rankNameOf = () => {
        const rawRank = snapshot?.affinity.rank ?? '?';
        const rankEn = snapshot?.affinity.rankEn;
        if (englishUi && rankEn !== undefined)
            return rankEn;
        const rankKey = `pet.rank.name.${rawRank}`;
        const localized = props.t(rankKey);
        return localized !== rankKey ? localized : rawRank;
    };
    const panelStat = (slot, i18nKey, values) => {
        const format = panel?.stats?.[slot] ?? props.t(i18nKey, values);
        if (panel?.stats?.[slot] === undefined)
            return format;
        const all = {
            rank: values.rank !== undefined ? values.rank : rankNameOf(),
            n: snapshot?.treats.stocked ?? 0,
            points: snapshot?.affinity.points ?? 0,
        };
        let text = format;
        for (const [name, value] of Object.entries(all))
            text = text.replaceAll('{' + name + '}', String(value));
        return text;
    };
    const panelShows = (action) => panel?.actions === undefined || panel.actions.includes(action);
    useEffect(() => {
        if (props.visual !== undefined)
            return;
        setImageReady(false);
        let cancelled = false;
        let retryTimer;
        let attempt = 0;
        const maxAttempts = 3;
        let activeImg = null;
        const loadAtlas = () => {
            const img = new Image();
            activeImg = img;
            img.onload = () => {
                if (!cancelled)
                    setImageReady(true);
            };
            img.onerror = () => {
                if (cancelled)
                    return;
                if (attempt < maxAttempts) {
                    attempt += 1;
                    const delay = Math.min(1000 * Math.pow(2, attempt - 1), 8000);
                    retryTimer = setTimeout(loadAtlas, delay);
                }
            };
            img.src = definition.atlasUrl;
        };
        loadAtlas();
        return () => {
            cancelled = true;
            if (retryTimer !== undefined)
                clearTimeout(retryTimer);
            if (activeImg !== null) {
                activeImg.onload = null;
                activeImg.onerror = null;
            }
        };
    }, [definition.atlasUrl, props.visual]);
    const spriteScale = display.size / cell.height;
    const phase = snapshot?.phase ?? 'idle';
    const animation = snapshot?.animation ?? 'idle';
    const scaleRef = useRef(spriteScale);
    scaleRef.current = spriteScale;
    const paintedRef = useRef(null);
    useEffect(() => {
        if (props.visual !== undefined)
            return;
        const reduceMotion = typeof window !== 'undefined'
            && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
        const sequence = animation === animationForPhase(phase) ? sequences?.[phase] : undefined;
        const timeline = sequence === undefined ? undefined : createSequenceTimeline(sequence, tracks);
        const sequenceItems = sequence === undefined ? undefined : new Map(sequence.map(itemAnimation => {
            const itemRow = rowOfTrack(itemAnimation);
            return [itemAnimation, {
                    row: itemRow,
                    track: trimTrack(tracks[itemAnimation], rows[itemRow] ?? tracks[itemAnimation].frames.length),
                }];
        }));
        const leadAnimation = sequence?.[0] ?? animation;
        const row = rowOfTrack(leadAnimation);
        const track = trimTrack(tracks[leadAnimation], rows[row] ?? tracks[leadAnimation].frames.length);
        let lastPosStr = '';
        const paint = (frameRow, col) => {
            paintedRef.current = { row: frameRow, col };
            const pos = framePosition(cell, frameRow, col, scaleRef.current);
            const posStr = pos.x + 'px ' + pos.y + 'px';
            if (posStr === lastPosStr)
                return;
            lastPosStr = posStr;
            if (spriteRef.current !== null) {
                spriteRef.current.style.backgroundPosition = posStr;
            }
        };
        paint(row, track.frames[0]);
        if (reduceMotion)
            return;
        let timer = 0;
        let last = performance.now();
        let sequenceElapsed = 0;
        const schedule = (delay) => {
            timer = window.setTimeout(tick, Math.max(1, delay));
        };
        const tick = () => {
            timer = 0;
            const now = performance.now();
            const delta = now - last;
            last = now;
            if (timeline !== undefined && sequenceItems !== undefined) {
                sequenceElapsed += delta;
                const current = timeline.frameAt(sequenceElapsed);
                const item = sequenceItems.get(current.animation);
                paint(item.row, item.track.frames[current.frameIndex]);
                schedule(timeline.remainingAt(sequenceElapsed));
                return;
            }
            const st = frameRef.current;
            if (st.track !== animation) {
                st.track = animation;
                st.index = 0;
                st.elapsed = 0;
            }
            st.elapsed += delta;
            const maxIndex = track.frames.length - 1;
            while (st.elapsed >= (track.durations[st.index] ?? 0) && st.index < maxIndex) {
                st.elapsed -= track.durations[st.index] ?? 0;
                st.index += 1;
            }
            if (st.elapsed >= (track.durations[st.index] ?? 0)) {
                if (!track.loop) {
                    st.index = maxIndex;
                    paint(row, track.frames[st.index]);
                    return;
                }
                st.elapsed = 0;
                st.index = 0;
            }
            paint(row, track.frames[st.index]);
            schedule((track.durations[st.index] ?? 0) - st.elapsed);
        };
        schedule(0);
        return () => window.clearTimeout(timer);
    }, [animation, phase, cell, columns, rows, tracks, sequences, props.visual]);
    useLayoutEffect(() => {
        const painted = paintedRef.current;
        if (props.visual !== undefined || painted === null || spriteRef.current === null)
            return;
        const pos = framePosition(cell, painted.row, painted.col, spriteScale);
        spriteRef.current.style.backgroundPosition = pos.x + 'px ' + pos.y + 'px';
    }, [spriteScale, cell, props.visual]);
    const feedbackDoneRef = useRef(props.onFeedbackDone);
    feedbackDoneRef.current = props.onFeedbackDone;
    useEffect(() => {
        if (feedback === null)
            return;
        const timer = window.setTimeout(() => feedbackDoneRef.current(), 2600);
        return () => window.clearTimeout(timer);
    }, [feedback]);
    const draggedRef = useRef(false);
    const clearHideTimer = () => {
        if (hideTimerRef.current !== null) {
            window.clearTimeout(hideTimerRef.current);
            hideTimerRef.current = null;
        }
    };
    useEffect(() => () => clearHideTimer(), []);
    const onPointerDown = (e) => {
        if (props.dragDisabled === true)
            return;
        const current = walkTargetRef.current ?? dragPosRef.current ?? { right: display.right, bottom: display.bottom };
        endWalk(false);
        e.preventDefault();
        e.target.setPointerCapture?.(e.pointerId);
        dragRef.current = { startX: e.clientX, startY: e.clientY, ...current };
        draggedRef.current = false;
        setHovered(false);
    };
    const onPointerMove = (e) => {
        const drag = dragRef.current;
        if (drag === null)
            return;
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
            if (!draggedRef.current)
                props.onDraggingChange?.(true);
            draggedRef.current = true;
        }
        const right = clampOffset(drag.right - dx, window.innerWidth - 40);
        const bottom = clampOffset(drag.bottom - dy, window.innerHeight - 40);
        setDragPos({ right, bottom });
    };
    const onPointerUp = () => {
        if (dragRef.current === null)
            return;
        dragRef.current = null;
        if (draggedRef.current)
            props.onDraggingChange?.(false);
        if (dragPos !== null)
            props.onDragEnd(dragPos.right, dragPos.bottom);
    };
    const [facingRight, setFacingRight] = useState(false);
    const walkRafRef = useRef(0);
    const walkTargetRef = useRef(null);
    const dragPosRef = useRef(dragPos);
    dragPosRef.current = dragPos;
    const pos = walkTargetRef.current ?? dragPos ?? { right: display.right, bottom: display.bottom };
    const scaled = scaledCellSize(cell, spriteScale);
    const spriteWidth = scaled.width;
    const spriteHeight = scaled.height;
    const endWalk = (persist) => {
        if (walkRafRef.current === 0)
            return;
        window.cancelAnimationFrame(walkRafRef.current);
        walkRafRef.current = 0;
        setFacingRight(false);
        const settled = walkTargetRef.current;
        walkTargetRef.current = null;
        if (settled === null)
            return;
        setDragPos(settled);
        if (persist)
            props.onDragEnd(settled.right, settled.bottom);
    };
    useEffect(() => {
        const bus = props.bus;
        if (bus === undefined)
            return undefined;
        bus.walk = (direction, distance, speed) => {
            if (dragRef.current !== null || walkRafRef.current !== 0)
                return 0;
            const current = dragPosRef.current ?? { right: display.right, bottom: display.bottom };
            const margin = 8;
            const maxRight = Math.max(margin, window.innerWidth - spriteWidth - margin);
            const maxBottom = Math.max(margin, window.innerHeight - spriteHeight - margin);
            const wanted = { ...current };
            if (direction === 'left')
                wanted.right = current.right + distance;
            else if (direction === 'right')
                wanted.right = current.right - distance;
            else if (direction === 'up')
                wanted.bottom = current.bottom + distance;
            else
                wanted.bottom = current.bottom - distance;
            const target = {
                right: Math.max(margin, clampOffset(wanted.right, maxRight)),
                bottom: Math.max(margin, clampOffset(wanted.bottom, maxBottom)),
            };
            const travelled = direction === 'left' ? target.right - current.right
                : direction === 'right' ? current.right - target.right
                    : direction === 'up' ? target.bottom - current.bottom
                        : current.bottom - target.bottom;
            if (travelled < 1)
                return 0;
            const duration = Math.max(150, (travelled / Math.max(1, speed)) * 1000);
            const startedAt = performance.now();
            setFacingRight(direction === 'right');
            walkTargetRef.current = current;
            const step = (now) => {
                const t = Math.min(1, Math.max(0, (now - startedAt) / duration));
                const next = {
                    right: current.right + (target.right - current.right) * t,
                    bottom: current.bottom + (target.bottom - current.bottom) * t,
                };
                walkTargetRef.current = next;
                const el = floatRef.current;
                if (el !== null) {
                    el.style.right = next.right + 'px';
                    el.style.bottom = next.bottom + 'px';
                }
                if (t < 1) {
                    walkRafRef.current = window.requestAnimationFrame(step);
                    return;
                }
                walkRafRef.current = 0;
                walkTargetRef.current = null;
                setFacingRight(false);
                setDragPos(next);
                props.onDragEnd(next.right, next.bottom);
            };
            walkRafRef.current = window.requestAnimationFrame(step);
            return travelled;
        };
        return () => {
            bus.walk = undefined;
            if (walkRafRef.current !== 0) {
                window.cancelAnimationFrame(walkRafRef.current);
                walkRafRef.current = 0;
            }
            setFacingRight(false);
            walkTargetRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- one registration per sprite
    }, [props.bus, definition.id, display.right, display.bottom, spriteWidth]);
    const bubbleScale = bubbleScaleFor(display);
    const statusBubblesOn = (snapshot?.statusBubbles ?? 'auto') !== 'off';
    const sessionBubbles = statusBubblesOn ? (snapshot?.sessions ?? []) : [];
    const stackOpen = stackPeek || stackPinned;
    const collapsed = !stackOpen && sessionBubbles.length > 1;
    const visibleSessions = collapsed ? sessionBubbles.slice(0, 1) : sessionBubbles;
    const statusBubble = statusBubblesOn && feedback === null && sessionBubbles.length === 0
        ? snapshot?.bubble
        : undefined;
    const announced = snapshot?.announcements ?? (snapshot?.announcement !== undefined ? [snapshot.announcement] : []);
    const now = Date.now();
    const usageAnnouncements = feedback === null ? announced.filter(entry => announcementFresh(entry, now)) : [];
    const bubblePresent = feedback !== null || sessionBubbles.length > 0 || statusBubble !== undefined || usageAnnouncements.length > 0;
    const displayName = snapshot?.name ?? definition.displayName;
    const decoration = snapshot?.decoration;
    useEffect(() => {
        if (sessionBubbles.length <= 1)
            setStackPinned(false);
    }, [sessionBubbles.length]);
    useLayoutEffect(() => {
        if (!hovered) {
            setPanelAbove(false);
            setPanelLift(0);
            return;
        }
        const updatePanelPlacement = () => {
            const sprite = spriteRef.current;
            const panel = panelRef.current;
            if (sprite === null || panel === null)
                return;
            const availableBelow = window.innerHeight - sprite.getBoundingClientRect().bottom;
            const above = availableBelow < panel.getBoundingClientRect().height + 8;
            setPanelAbove(above);
            const bubbleHeight = above ? bubbleRef.current?.getBoundingClientRect().height ?? 0 : 0;
            setPanelLift(bubbleHeight > 0 ? Math.ceil(bubbleHeight) + 14 : 0);
        };
        updatePanelPlacement();
        window.addEventListener('resize', updatePanelPlacement);
        return () => window.removeEventListener('resize', updatePanelPlacement);
    }, [hovered, renaming, pos.right, pos.bottom, display.size, bubblePresent, sessionBubbles.length, stackOpen, feedback]);
    const float = (_jsxs("div", { ref: floatRef, className: styles.float, style: {
            right: pos.right,
            bottom: pos.bottom,
            zIndex: 2147483000,
            ...{ '--pet-bubble-scale': String(bubbleScale) },
        }, onPointerEnter: () => {
            clearHideTimer();
            setHovered(true);
        }, onPointerLeave: (e) => {
            const next = e.relatedTarget;
            if (next instanceof Node && floatRef.current?.contains(next))
                return;
            if (renaming)
                return;
            clearHideTimer();
            hideTimerRef.current = window.setTimeout(() => setHovered(false), 300);
        }, children: [_jsx("div", { className: styles.spriteWrap, style: { width: spriteWidth, height: spriteHeight }, children: _jsx("div", { ref: spriteRef, className: styles.sprite, style: {
                        width: spriteWidth,
                        height: spriteHeight,
                        ...(props.visual === undefined
                            ? {
                                backgroundImage: imageReady ? 'url(' + definition.atlasUrl + ')' : undefined,
                                backgroundSize: (scaled.width * columns) + 'px ' + (scaled.height * (definition.atlasRows ?? rows.length)) + 'px',
                                backgroundRepeat: 'no-repeat',
                                backgroundPosition: '0 0',
                            }
                            : {}),
                        cursor: dragRef.current === null ? 'grab' : 'grabbing',
                        ...(facingRight ? { transform: 'scaleX(-1)' } : {}),
                    }, onPointerDown: onPointerDown, onPointerMove: onPointerMove, onPointerUp: onPointerUp, onClick: (e) => {
                        if (draggedRef.current)
                            return;
                        if (props.onGameplayTap !== undefined && spriteRef.current !== null) {
                            const rect = spriteRef.current.getBoundingClientRect();
                            if (rect.width > 0 && rect.height > 0) {
                                props.onGameplayTap((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
                            }
                        }
                        props.onPet();
                    }, role: "button", "aria-label": definition.displayName, children: props.visual }) }), props.hud, feedback !== null && (_jsx("div", { ref: bubbleRef, className: clsx(styles.bubble, feedback.kind === 'feed' ? styles.bubbleFeed : styles.bubblePet), children: feedback.text }, feedback.at)), feedback === null && (sessionBubbles.length > 0 || statusBubble !== undefined || usageAnnouncements.length > 0) && (_jsxs("div", { ref: bubbleRef, className: styles.bubbleStack, onPointerEnter: () => setStackPeek(true), onPointerLeave: () => setStackPeek(false), children: [visibleSessions.map((session, index) => {
                        const speaksWhisper = session.whisper !== undefined;
                        const bubble = (_jsxs("button", { type: "button", className: clsx(styles.bubble, styles.bubbleStatus, styles.bubbleClickable, speaksWhisper && styles.bubbleWhisper), title: props.t('pet.openSessionHint'), onClick: () => { props.onOpenSession(session.sessionId); }, children: [index === 0 && !speaksWhisper && decoration !== undefined && (_jsx(StatusOrnament, { decoration: decoration, phase: phase })), session.whisper ?? session.bubble] }, speaksWhisper ? 'whisper:' + session.whisper : session.sessionId));
                        if (index !== 0 || sessionBubbles.length <= 1)
                            return bubble;
                        return (_jsxs("span", { className: styles.bubbleAnchor, children: [bubble, _jsx("button", { type: "button", className: styles.bubbleMore, title: stackOpen
                                        ? props.t('pet.collapseSessions')
                                        : props.t('pet.moreSessions', { n: sessionBubbles.length - 1 }), "aria-label": stackOpen
                                        ? props.t('pet.collapseSessions')
                                        : props.t('pet.moreSessions', { n: sessionBubbles.length - 1 }), "aria-expanded": stackOpen, onClick: (e) => {
                                        e.stopPropagation();
                                        setStackPinned(open => !open);
                                    }, children: stackOpen ? '×' : '+' + String(sessionBubbles.length - 1) })] }, "primary"));
                    }), sessionBubbles.length === 0 && statusBubble !== undefined && (_jsxs("div", { className: clsx(styles.bubble, styles.bubbleStatus), role: "status", "aria-live": "polite", children: [decoration !== undefined && (_jsx(StatusOrnament, { decoration: decoration, phase: phase })), statusBubble] }, "status")), usageAnnouncements.map(entry => (_jsx(UsageAnnouncementBubble, { announcement: entry }, entry.source)))] })), hovered && dragRef.current === null && (_jsx("div", { ref: panelRef, className: clsx(styles.panel, panelAbove && styles.panelAbove), "data-placement": panelAbove ? 'above' : 'below', style: panelAbove && panelLift > 0
                    ? { marginBottom: panelLift }
                    : undefined, onPointerEnter: () => {
                    clearHideTimer();
                }, children: renaming ? (_jsxs("div", { className: styles.renameRow, children: [_jsx("input", { className: styles.nameInput, value: nameDraft, maxLength: 20, placeholder: props.t('pet.namePlaceholder'), autoFocus: true, onChange: (e) => setNameDraft(e.target.value), onCompositionStart: () => { composingRef.current = true; }, onCompositionEnd: () => { composingRef.current = false; }, onKeyDown: (e) => {
                                if (composingRef.current || e.nativeEvent.isComposing || e.key === 'Process')
                                    return;
                                if (e.key === 'Enter') {
                                    const trimmed = nameDraft.trim();
                                    if (trimmed !== '') {
                                        props.onRename(trimmed);
                                        setRenaming(false);
                                    }
                                }
                                else if (e.key === 'Escape') {
                                    setRenaming(false);
                                }
                            } }), _jsx("button", { type: "button", className: styles.action, onClick: () => {
                                const trimmed = nameDraft.trim();
                                if (trimmed !== '') {
                                    props.onRename(trimmed);
                                    setRenaming(false);
                                }
                            }, children: panelLabel('confirm', props.t('pet.confirm')) })] })) : (_jsxs(_Fragment, { children: [_jsxs("div", { className: styles.rankRow, children: [_jsx("span", { className: styles.nameCell, children: displayName }), _jsx("span", { className: styles.statRank, children: panelStat('rank', 'pet.rank', { rank: rankNameOf() }) })] }), _jsxs("div", { className: styles.rankRow, children: [_jsx("span", { className: styles.statTreats, children: panelStat('treats', 'pet.treats', { n: snapshot?.treats.stocked ?? 0 }) }), _jsx("span", { className: styles.statPoints, children: panelStat('points', 'pet.points', { points: snapshot?.affinity.points ?? 0 }) })] }), _jsxs("div", { className: styles.actions, children: [panelShows('feed') && (_jsx("button", { type: "button", className: styles.action, onClick: props.onFeed, children: panelLabel('feed', props.t('pet.feed')) })), panelShows('rename') && (_jsx("button", { type: "button", className: styles.action, onClick: () => {
                                        clearHideTimer();
                                        setNameDraft(displayName);
                                        setRenaming(true);
                                    }, children: panelLabel('rename', props.t('pet.rename')) })), panelShows('hide') && (_jsx("button", { type: "button", className: styles.action, onClick: props.onHide, children: panelLabel('hide', props.t('pet.hide')) })), props.onGameplayMenu !== undefined && (_jsx("button", { type: "button", className: styles.action, onClick: props.onGameplayMenu, children: props.t('pet.gameplay.menu') })), (snapshot?.panelActions ?? []).map(action => (_jsx("button", { type: "button", className: styles.action, "data-dsh-pet-panel-action": action.id, ...(action.title === undefined ? {} : { title: action.title }), onClick: () => { props.onPanelAction(action.id); }, children: action.label }, action.id)))] })] })) }))] }));
    return createPortal(float, props.portalTarget ?? document.body);
}
