import { jsx as _jsx } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { createPhaseStream } from "../../phase-stream.js";
import { defaultPetRendererRegistry } from "../registry.js";
export function Live2dVisualMount(props) {
    const containerRef = useRef(null);
    const streamRef = useRef(null);
    const handleRef = useRef(null);
    const downRef = useRef(null);
    const [error, setError] = useState(null);
    useEffect(() => {
        setError(null);
        const container = containerRef.current;
        const live2d = props.definition.live2d;
        if (container === null || live2d === undefined)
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
            handle = defaultPetRendererRegistry.mount('live2d', ctx, live2d);
        }
        catch {
            setError('load-failed');
            return () => { for (const fn of cleanups.splice(0))
                fn(); };
        }
        handleRef.current = handle;
        handle.onError?.(setError);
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
    return (_jsx("div", { ref: containerRef, "data-dsh-pet-live2d": props.definition.id, style: { width: '100%', height: '100%' }, onPointerDown: (e) => { downRef.current = { x: e.clientX, y: e.clientY }; }, onPointerUp: (e) => {
            const down = downRef.current;
            downRef.current = null;
            if (down === null)
                return;
            if (Math.abs(e.clientX - down.x) > 4 || Math.abs(e.clientY - down.y) > 4)
                return;
            const rect = e.currentTarget.getBoundingClientRect();
            handleRef.current?.tap(e.clientX - rect.left, e.clientY - rect.top);
        }, children: error !== null && (_jsx("span", { "data-dsh-pet-live2d-error": error, children: error === 'core-missing'
                ? props.t('pet.live2d.core-missing')
                : error === 'vendor-missing'
                    ? props.t('pet.live2d.vendor-missing')
                    : props.t('pet.live2d.load-failed') })) }));
}
