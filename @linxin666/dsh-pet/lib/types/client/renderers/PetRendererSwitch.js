import { Fragment as _Fragment, jsx as _jsx } from "react/jsx-runtime";
import { cloneElement, isValidElement, useRef } from 'react';
import { createDragStream } from "../drag-stream.js";
import { defaultPetRendererRegistry } from "./registry.js";
import { Live2dVisualMount } from "./live2d/Live2dVisualMount.js";
import { Frames2dVisualMount } from "./Frames2dVisualMount.js";
export function PetRendererSwitch(props) {
    const renderer = props.definition.renderer ?? 'sprite2d';
    const dragRef = useRef(null);
    if (dragRef.current === null || dragRef.current.id !== props.definition.id) {
        dragRef.current = { id: props.definition.id, stream: createDragStream() };
    }
    const drag = props.drag ?? dragRef.current.stream;
    if (renderer === 'sprite2d')
        return _jsx(_Fragment, { children: props.children });
    if (renderer === 'frames2d' && defaultPetRendererRegistry.has('frames2d') && isValidElement(props.children)) {
        const visual = (_jsx(Frames2dVisualMount, { definition: props.definition, phase: props.phase, onPet: props.onPet, drag: drag, ...(props.bus === undefined ? {} : { bus: props.bus }), t: props.t }));
        return cloneElement(props.children, { visual, onDraggingChange: (dragging) => drag.push(dragging) });
    }
    if (renderer === 'live2d' && defaultPetRendererRegistry.has('live2d') && isValidElement(props.children)) {
        const visual = (_jsx(Live2dVisualMount, { definition: props.definition, phase: props.phase, onPet: props.onPet, t: props.t }));
        return cloneElement(props.children, { visual });
    }
    return (_jsx("span", { "data-dsh-pet-renderer-fallback": renderer, children: props.t('pet.renderer.unavailable', { renderer }) }));
}
