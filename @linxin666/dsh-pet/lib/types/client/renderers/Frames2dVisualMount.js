import { jsx as _jsx } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { createPhaseStream } from "../phase-stream.js";
import { defaultPetRendererRegistry } from "./registry.js";
export function Frames2dVisualMount(props) {
    const containerRef = useRef(null);
    const streamRef = useRef(null);
    const handleRef = useRef(null);
    const [invalid, setInvalid] = useState(false);
    useEffect(() => {
        setInvalid(false);
        const container = containerRef.current;
        const frames2d = props.definition.frames2d;
        if (container === null || frames2d === undefined)
            return undefined;
        streamRef.current ??= createPhaseStream(props.phase);
        const cleanups = [];
        const ctx = {
            petId: props.definition.id,
            assetBase: '/pet/' + encodeURIComponent(props.definition.id),
            container,
            phase: streamRef.current,
            interact: props.onPet,
            onCleanup: (fn) => { cleanups.push(fn); },
        };
        let handle;
        try {
            handle = defaultPetRendererRegistry.mount('frames2d', ctx, frames2d);
        }
        catch {
            setInvalid(true);
            return () => { for (const fn of cleanups.splice(0))
                fn(); };
        }
        handleRef.current = handle;
        if (props.bus !== undefined) {
            const gameplayBus = props.bus;
            gameplayBus.setTrack = (track) => { handleRef.current?.setState(track); };
            gameplayBus.setIdleTrack = (track) => { handleRef.current?.setIdleTrack(track); };
            if (gameplayBus.idleTrack !== undefined)
                handle.setIdleTrack(gameplayBus.idleTrack);
            cleanups.push(() => {
                gameplayBus.setTrack = undefined;
                gameplayBus.setIdleTrack = undefined;
            });
        }
        const dragTrack = props.definition.gameplay?.dragState ?? (frames2d.tracks.drag === undefined ? undefined : 'drag');
        const offDrag = props.drag.subscribe((dragging) => {
            if (dragTrack === undefined)
                return;
            if (dragging) {
                handle.setState(dragTrack);
                return;
            }
            handle.setState(props.definition.gameplay?.dragEndState);
        });
        cleanups.push(offDrag);
        return () => {
            handleRef.current = null;
            for (const fn of cleanups.splice(0))
                fn();
            handle.dispose();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- one activation per pet identity
    }, [props.definition]);
    useEffect(() => {
        streamRef.current?.push(props.phase);
    }, [props.phase]);
    return (_jsx("div", { ref: containerRef, "data-dsh-pet-frames2d": props.definition.id, style: { width: '100%', height: '100%', pointerEvents: 'none' }, children: invalid && (_jsx("span", { "data-dsh-pet-frames2d-error": "invalid-config", children: props.t('pet.renderer.unavailable', { renderer: 'frames2d' }) })) }));
}
