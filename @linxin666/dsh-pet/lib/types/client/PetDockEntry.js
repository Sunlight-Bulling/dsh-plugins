import { jsx as _jsx } from "react/jsx-runtime";
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { PetSprite } from "./PetSprite.js";
import { PetRendererSwitch } from "./renderers/PetRendererSwitch.js";
import { createDragStream } from "./drag-stream.js";
import { GameplayHud } from "./gameplay-hud.js";
import styles from './pet.module.css';
const DEFAULT_DISPLAY = { visible: true, size: 160, right: 24, bottom: 20, bubbleScale: 1 };
export function PetDockEntry(props) {
    const { store, ensure } = props;
    const ui = useSyncExternalStore(store.subscribe, store.getSnapshot);
    const snapshot = ui.snapshot;
    const feedback = ui.feedback;
    const definition = ui.pets.find(entry => entry.id === snapshot?.pet.id) ?? null;
    const visible = snapshot?.display.visible ?? true;
    useEffect(() => {
        ensure();
    }, [ensure]);
    const auxRef = useRef(null);
    if (definition !== null && (auxRef.current === null || auxRef.current.id !== definition.id)) {
        auxRef.current = { id: definition.id, bus: {}, drag: createDragStream() };
    }
    const aux = auxRef.current;
    const gameplay = definition?.gameplay;
    if (visible) {
        return (_jsx("span", { "data-pet-dock": true, "data-testid": "pet-dock", children: snapshot === null || definition === null
                ? null
                : (_jsx(PetRendererSwitch, { definition: definition, phase: snapshot?.phase ?? 'idle', onPet: props.pet, ...(aux === null ? {} : { drag: aux.drag, bus: aux.bus }), t: props.t, children: _jsx(PetSprite, { snapshot: snapshot, definition: definition, display: snapshot.display, feedback: feedback, onPet: props.pet, onFeed: props.feed, onHide: props.hide, onDragEnd: props.dragEnd, onRename: props.rename, onPanelAction: props.panelAction, onOpenSession: props.openSession, onFeedbackDone: props.feedbackDone, portalTarget: props.portalTarget, dragDisabled: snapshot.gameplay?.mode === 'work', ...(aux === null ? {} : { bus: aux.bus }), lang: props.lang, ...(gameplay === undefined || aux === null
                            ? {}
                            : {
                                onGameplayTap: (fx, fy) => aux.bus.tap?.(fx, fy),
                                onGameplayMenu: () => aux.bus.openCard?.(),
                                hud: (_jsx(GameplayHud, { definition: definition, store: store, api: props.gameplay, bus: aux.bus, drag: aux.drag, t: props.t })),
                            }), t: props.t }) })) }));
    }
    const display = snapshot?.display ?? DEFAULT_DISPLAY;
    return (_jsx("button", { type: "button", className: styles.summon, style: {
            position: 'fixed',
            right: display.right,
            bottom: display.bottom,
            zIndex: 2147483000,
        }, onClick: props.summon, "data-testid": "pet-summon", "data-dsh-part": "summon-button", children: props.t('pet.summon', { name: snapshot?.name ?? '' }) }));
}
