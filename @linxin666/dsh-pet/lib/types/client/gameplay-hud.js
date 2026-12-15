import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { declaredModes, modeStateOf, PET_ROAM_DIRECTIONS, touchZoneAt } from "../gameplay.js";
import styles from './pet.module.css';
let floatSeq = 0;
export function GameplayHud(props) {
    const { definition, store, api, bus } = props;
    const ui = useSyncExternalStore(store.subscribe, store.getSnapshot);
    const def = definition.gameplay;
    const view = ui.snapshot?.gameplay;
    const persistedSkin = ui.snapshot?.skin;
    const [open, setOpen] = useState(false);
    const [page, setPage] = useState('root');
    const [skinId, setSkinId] = useState(undefined);
    const skinIdRef = useRef(undefined);
    skinIdRef.current = skinId;
    const hudRef = useRef(null);
    const cardRef = useRef(null);
    const [floats, setFloats] = useState([]);
    const modeRef = useRef(view?.mode ?? null);
    modeRef.current = view?.mode ?? null;
    const viewRef = useRef(view);
    viewRef.current = view;
    const draggingRef = useRef(false);
    const touchLockUntilRef = useRef(0);
    const missRef = useRef(0);
    const busyRef = useRef(false);
    const roamHeldRef = useRef(false);
    const actHeldRef = useRef(false);
    const roamTimerRef = useRef(0);
    const tr = props.t;
    const statLabel = (name) => tr('pet.gameplay.stat.' + name);
    const currencyLabel = (name) => tr('pet.gameplay.currency.' + name);
    const pushFloat = (text) => {
        const id = ++floatSeq;
        setFloats(list => [...list.slice(-3), { id, text }]);
        window.setTimeout(() => {
            setFloats(list => list.filter(entry => entry.id !== id));
        }, 1100);
    };
    const applyResult = (result) => {
        if (result.view !== undefined)
            store.actions.setGameplayView(result.view);
    };
    const yieldRoam = () => {
        if (roamTimerRef.current !== 0) {
            window.clearTimeout(roamTimerRef.current);
            roamTimerRef.current = 0;
        }
        roamHeldRef.current = false;
    };
    useEffect(() => {
        if (def === undefined)
            return undefined;
        const holdTrack = (track, holdMs) => {
            yieldRoam();
            bus.setTrack?.(track);
            touchLockUntilRef.current = Date.now() + holdMs;
            window.setTimeout(() => {
                if (Date.now() >= touchLockUntilRef.current)
                    bus.setTrack?.(undefined);
            }, holdMs);
        };
        const speak = (phrases) => {
            if (phrases !== undefined && phrases.length > 0) {
                const phrase = phrases[Math.floor(Math.random() * phrases.length)];
                store.actions.setFeedback({ text: phrase, kind: 'none', at: Date.now() });
            }
        };
        const trackDuration = (track) => definition.frames2d?.tracks[track]?.durations.reduce((sum, ms) => sum + ms, 0) ?? 0;
        bus.tap = (fx, fy) => {
            if (modeRef.current !== null && modeRef.current !== 'work') {
                void api.setMode(null).then(applyResult, () => undefined);
                return;
            }
            if (modeRef.current === 'work')
                return;
            const box = def.hitBox ?? { x0: 0, y0: 0, x1: 1, y1: 1 };
            const hx = (fx - box.x0) / (box.x1 - box.x0);
            const hy = (fy - box.y0) / (box.y1 - box.y0);
            if (hx < 0 || hx > 1 || hy < 0 || hy > 1)
                return;
            if (Date.now() < touchLockUntilRef.current) {
                void api.touch().then(applyResult, () => undefined);
                return;
            }
            const activeSkin = definition.frames2d?.skins?.find(skin => skin.id === skinIdRef.current);
            if (activeSkin !== undefined) {
                const actions = activeSkin.clickActions ?? [];
                if (actions.length > 0) {
                    let roll = Math.random();
                    const fired = actions.find(action => {
                        if (roll < action.probability)
                            return true;
                        roll -= action.probability;
                        return false;
                    });
                    if (fired !== undefined) {
                        holdTrack(fired.track, trackDuration(fired.track) || 3000);
                        speak(fired.phrases);
                        return;
                    }
                }
                void api.touch().then(applyResult, () => undefined);
                return;
            }
            const zone = def.touch === undefined ? undefined : touchZoneAt(def.touch, hy);
            if (zone === undefined)
                return;
            void api.touch(zone.name).then((result) => {
                applyResult(result);
                if (result.hit !== true)
                    return;
                if (result.state !== undefined)
                    holdTrack(result.state, result.stateMs ?? 3000);
                if (result.phrase !== undefined) {
                    store.actions.setFeedback({ text: result.phrase, kind: 'none', at: Date.now() });
                }
            }, () => undefined);
        };
        return () => { bus.tap = undefined; };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- one registration per pet definition
    }, [definition.id, def]);
    useEffect(() => {
        bus.openCard = (next) => {
            setOpen(prev => next ?? !prev);
            setPage('root');
        };
        return () => { bus.openCard = undefined; };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- one registration per bus
    }, [bus]);
    useLayoutEffect(() => {
        if (!open)
            return undefined;
        const hud = hudRef.current;
        const card = cardRef.current;
        if (hud === null || card === null)
            return undefined;
        const place = () => {
            const box = hud.parentElement?.getBoundingClientRect();
            if (box === undefined)
                return;
            const gap = 8;
            const width = card.getBoundingClientRect().width;
            const toRight = window.innerWidth - box.right;
            const x = toRight >= width + gap ? box.width + gap : -(width + gap);
            card.style.transform = 'translate(' + Math.round(x) + 'px, ' + Math.round(-box.height / 2) + 'px) translateY(50%)';
            card.style.maxHeight = Math.round(box.height) + 'px';
        };
        place();
        window.addEventListener('resize', place);
        return () => { window.removeEventListener('resize', place); };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- one placement per open/page change
    }, [open, page]);
    useEffect(() => {
        return props.drag.subscribe((dragging) => {
            draggingRef.current = dragging;
            if (dragging)
                yieldRoam();
            if (dragging && modeRef.current !== null && modeRef.current !== 'work') {
                void api.setMode(null).then(applyResult, () => undefined);
            }
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- one subscription per drag stream
    }, [props.drag]);
    useEffect(() => {
        const director = def?.idleDirector;
        if (def === undefined || director === undefined)
            return undefined;
        const total = director.idleWeight + director.acts.reduce((sum, act) => sum + act.weight, 0);
        if (total <= 0)
            return undefined;
        let actTimer = 0;
        const timer = window.setInterval(() => {
            if (modeRef.current !== null || draggingRef.current)
                return;
            if (Date.now() < touchLockUntilRef.current)
                return;
            if (roamHeldRef.current)
                return;
            if (actHeldRef.current)
                return;
            let pickedAct;
            if (missRef.current >= director.maxMiss) {
                const actTotal = director.acts.reduce((sum, act) => sum + act.weight, 0);
                let actRoll = Math.random() * actTotal;
                for (const act of director.acts) {
                    actRoll -= act.weight;
                    if (actRoll < 0) {
                        pickedAct = act;
                        break;
                    }
                }
            }
            else {
                let roll = Math.random() * total;
                for (const act of director.acts) {
                    roll -= act.weight;
                    if (roll < 0) {
                        pickedAct = act;
                        break;
                    }
                }
            }
            if (pickedAct === undefined) {
                missRef.current += 1;
                return;
            }
            missRef.current = 0;
            actHeldRef.current = true;
            bus.setTrack?.(pickedAct.track);
            const holdMs = definition.frames2d?.tracks[pickedAct.track]?.durations.reduce((sum, ms) => sum + ms, 0) ?? 0;
            window.clearTimeout(actTimer);
            actTimer = window.setTimeout(() => { actHeldRef.current = false; }, holdMs > 0 ? holdMs : 3000);
            if (pickedAct.phrases !== undefined && pickedAct.phrases.length > 0) {
                const phrase = pickedAct.phrases[Math.floor(Math.random() * pickedAct.phrases.length)];
                store.actions.setFeedback({ text: phrase, kind: 'none', at: Date.now() });
            }
        }, director.intervalMs);
        return () => {
            window.clearInterval(timer);
            window.clearTimeout(actTimer);
            actHeldRef.current = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- one director per pet definition
    }, [definition.id, def]);
    useEffect(() => {
        const work = def?.work;
        if (def === undefined || work === undefined || view?.mode !== 'work')
            return undefined;
        const skinGameplay = definition.frames2d?.skins?.find(skin => skin.id === skinIdRef.current)?.gameplayTracks;
        const trackOf = (state) => skinGameplay?.[state] ?? state;
        bus.setTrack?.(trackOf(work.state));
        let resultTimer = 0;
        const timer = window.setInterval(() => {
            if (busyRef.current)
                return;
            busyRef.current = true;
            void api.workTick().then((result) => {
                busyRef.current = false;
                if (modeRef.current !== 'work')
                    return;
                applyResult(result);
                if (result.ok !== true || result.outcome === undefined)
                    return;
                const resultTrack = trackOf(result.outcome === 'success' ? work.successState : work.failState);
                const hold = result.outcome === 'success' ? work.resultMs?.success ?? 1300 : work.resultMs?.fail ?? 1900;
                bus.setTrack?.(resultTrack);
                resultTimer = window.setTimeout(() => {
                    if (modeRef.current === 'work')
                        bus.setTrack?.(trackOf(work.state));
                }, hold);
            }, () => { busyRef.current = false; });
        }, work.tickMs);
        return () => {
            window.clearInterval(timer);
            window.clearTimeout(resultTimer);
            bus.setTrack?.(undefined);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the loop keys on the mode and the selected skin
    }, [definition.id, def, view?.mode, skinId]);
    useEffect(() => {
        const active = view?.mode;
        if (def === undefined || active === undefined || active === null || active === 'work')
            return undefined;
        const hold = modeStateOf(def, active);
        if (hold === undefined)
            return undefined;
        const skinGameplay = definition.frames2d?.skins?.find(skin => skin.id === skinIdRef.current)?.gameplayTracks;
        yieldRoam();
        bus.setTrack?.(skinGameplay?.[active] ?? hold);
        return () => bus.setTrack?.(undefined);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the loop keys on the mode value
    }, [definition.id, def, view?.mode, skinId]);
    useEffect(() => {
        const roam = def?.roam;
        if (def === undefined || roam === undefined)
            return undefined;
        const roll = () => {
            if (modeRef.current !== null || draggingRef.current)
                return;
            if (Date.now() < touchLockUntilRef.current)
                return;
            if (roamHeldRef.current || actHeldRef.current)
                return;
            if (Math.random() >= roam.probability)
                return;
            const span = roam.distanceMax - roam.distanceMin;
            const distance = roam.distanceMin + Math.random() * span;
            const directions = roam.directions ?? PET_ROAM_DIRECTIONS;
            const direction = directions[Math.floor(Math.random() * directions.length)] ?? 'left';
            const travelled = bus.walk?.(direction, distance, roam.speed) ?? 0;
            if (travelled === 0)
                return;
            roamHeldRef.current = true;
            bus.setTrack?.(roam.state);
            roamTimerRef.current = window.setTimeout(() => {
                roamTimerRef.current = 0;
                if (!roamHeldRef.current)
                    return;
                roamHeldRef.current = false;
                bus.setTrack?.(undefined);
            }, Math.max(150, (Math.abs(travelled) / roam.speed) * 1000));
        };
        let timer = 0;
        const lead = window.setTimeout(() => {
            roll();
            timer = window.setInterval(roll, roam.intervalMs);
        }, Math.round(roam.intervalMs / 2));
        return () => {
            window.clearTimeout(lead);
            window.clearInterval(timer);
            yieldRoam();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- one director per pet definition
    }, [definition.id, def]);
    if (def === undefined || view === undefined)
        return null;
    const mode = view.mode;
    const stats = def.stats ?? {};
    const shop = def.shop;
    const menuModes = declaredModes(def);
    const modeLabel = (name, active) => {
        if (name === 'sleep')
            return tr(active ? 'pet.gameplay.wake' : 'pet.gameplay.sleep');
        const declared = def.modes?.[name];
        return (active ? declared?.activeLabel ?? declared?.label : declared?.label) ?? tr('pet.gameplay.' + name);
    };
    const modeChip = (name) => {
        if (name === 'work')
            return tr('pet.gameplay.working');
        if (name === 'sleep')
            return tr('pet.gameplay.sleeping');
        const declared = def.modes?.[name];
        return declared?.activeLabel ?? declared?.label ?? tr('pet.gameplay.' + name);
    };
    const buy = (itemId) => {
        void api.buy(itemId).then((result) => {
            applyResult(result);
            if (result.ok !== true) {
                if (result.error === 'insufficient-funds') {
                    const item = shop?.items.find(entry => entry.id === itemId);
                    pushFloat(tr('pet.gameplay.insufficient', { currency: currencyLabel(item?.currency ?? 'treats') }));
                }
                return;
            }
            if (result.prize !== undefined) {
                pushFloat(tr('pet.gameplay.prize', { amount: result.prize.amount, currency: currencyLabel(result.prize.currency) }));
            }
        }, () => undefined);
    };
    const setMode = (next) => {
        void api.setMode(next).then(applyResult, () => undefined);
    };
    useEffect(() => {
        setSkinId(persistedSkin);
    }, [definition.id, persistedSkin]);
    useEffect(() => {
        const skin = definition.frames2d?.skins?.find(candidate => candidate.id === skinId);
        bus.idleTrack = skin?.idleTrack;
        bus.setIdleTrack?.(skin?.idleTrack);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- one push per selection
    }, [definition.id, skinId, persistedSkin]);
    const skins = definition.frames2d?.skins;
    const skinTrackOf = (id) => id === undefined ? undefined : definition.frames2d?.skins?.find(candidate => candidate.id === id)?.idleTrack;
    const selectSkin = (skin) => {
        setSkinId(skin?.id);
        bus.setIdleTrack?.(skin?.idleTrack);
        const restore = () => {
            setSkinId(persistedSkin);
            bus.setIdleTrack?.(skinTrackOf(persistedSkin));
        };
        void api.setSkin(skin?.id).then((result) => {
            if (result.ok)
                return;
            restore();
        }, restore);
    };
    return (_jsxs("div", { ref: hudRef, className: styles.gameplayHud, "data-dsh-pet-gameplay": definition.id, children: [floats.map(entry => (_jsx("div", { className: styles.gameplayFloat, children: entry.text }, entry.id))), mode !== null && (_jsx("div", { className: styles.gameplayModeChip, children: modeChip(mode) })), open && (_jsxs("div", { ref: cardRef, className: styles.gameplayCard, "data-page": page, children: [page === 'root' && (_jsxs(_Fragment, { children: [_jsx("div", { className: styles.gameplayBars, children: Object.entries(stats).map(([name, stat]) => {
                                    const value = view.stats[name] ?? 0;
                                    return (_jsxs("div", { className: styles.gameplayBarRow, title: statLabel(name) + ' ' + String(value) + '/' + String(stat.max), children: [_jsx("span", { className: styles.gameplayBarLabel, children: statLabel(name) }), _jsx("span", { className: styles.gameplayBarTrack, children: _jsx("span", { className: styles.gameplayBarFill, style: { width: Math.round((value / stat.max) * 100) + '%' } }) })] }, name));
                                }) }), _jsxs("div", { className: styles.gameplayActions, children: [menuModes.map(name => (_jsx("button", { type: "button", className: styles.action, onClick: () => setMode(mode === name ? null : name), children: modeLabel(name, mode === name) }, name))), shop !== undefined && (_jsx("button", { type: "button", className: styles.action, onClick: () => setPage('shop'), children: tr('pet.gameplay.shop') })), skins !== undefined && skins.length > 0 && (_jsx("button", { type: "button", className: styles.action, onClick: () => setPage('skins'), children: tr('pet.gameplay.skin') })), def.work !== undefined && (_jsx("button", { type: "button", className: styles.action, onClick: () => setMode(mode === 'work' ? null : 'work'), children: tr(mode === 'work' ? 'pet.gameplay.stopWork' : 'pet.gameplay.work') }))] })] })), page === 'shop' && shop !== undefined && (_jsxs(_Fragment, { children: [_jsx("div", { className: styles.gameplayShopItems, children: shop.items.map(item => (_jsxs("button", { type: "button", className: styles.gameplayShopItem, onClick: () => buy(item.id), title: item.label + ' — ' + String(item.price) + ' ' + currencyLabel(item.currency), children: [item.image !== undefined && (_jsx("img", { className: styles.gameplayShopItemImage, src: item.image, alt: "", draggable: false })), _jsx("span", { className: styles.gameplayShopItemLabel, children: item.label }), _jsxs("span", { className: styles.gameplayShopItemPrice, children: [item.price, " ", currencyLabel(item.currency)] })] }, item.id))) }), _jsx("div", { className: styles.gameplayActions, children: _jsx("button", { type: "button", className: styles.action, onClick: () => setPage('root'), children: tr('pet.gameplay.back') }) })] })), page === 'skins' && skins !== undefined && (_jsxs(_Fragment, { children: [_jsxs("div", { className: styles.gameplaySkinItems, children: [_jsx("button", { type: "button", className: skinId === undefined ? styles.gameplaySkinItem + ' ' + styles.gameplaySkinItemActive : styles.gameplaySkinItem, onClick: () => selectSkin(undefined), children: tr('pet.gameplay.skinDefault') }), skins.map(skin => (_jsx("button", { type: "button", className: skinId === skin.id ? styles.gameplaySkinItem + ' ' + styles.gameplaySkinItemActive : styles.gameplaySkinItem, onClick: () => selectSkin(skin), children: skin.label }, skin.id)))] }), _jsx("div", { className: styles.gameplayActions, children: _jsx("button", { type: "button", className: styles.action, onClick: () => setPage('root'), children: tr('pet.gameplay.back') }) })] })), _jsx("button", { type: "button", className: styles.gameplayClose, "aria-label": tr('pet.gameplay.back'), onClick: () => setOpen(false), children: "\u00D7" })] }))] }));
}
