import { jsx as _jsx } from "react/jsx-runtime";
import sectionCss from './settings-section.module.css';
const PREVIEW_LIMIT = 72;
const DEFAULT_CELL = { width: 192, height: 208 };
export function PetPreview(props) {
    const { pet } = props;
    const renderer = pet.renderer ?? 'sprite2d';
    if (renderer === 'sprite2d' && pet.atlasUrl !== undefined) {
        const cell = pet.cell ?? DEFAULT_CELL;
        const scale = Math.min(PREVIEW_LIMIT / cell.width, PREVIEW_LIMIT / cell.height);
        const width = Math.max(1, Math.round(cell.width * scale));
        const height = Math.max(1, Math.round(cell.height * scale));
        const columns = pet.columns ?? 8;
        const rows = pet.atlasRows ?? 9;
        return (_jsx("span", { className: sectionCss.previewFrame, "aria-hidden": "true", children: _jsx("span", { className: sectionCss.previewAtlas, style: {
                    width,
                    height,
                    backgroundImage: `url("${pet.atlasUrl}")`,
                    backgroundSize: `${columns * width}px ${rows * height}px`,
                } }) }));
    }
    const frame = renderer === 'frames2d'
        ? pet.frames2d?.tracks.idle?.frames[0] ?? pet.atlasUrl
        : undefined;
    return (_jsx("span", { className: sectionCss.previewFrame, "aria-hidden": "true", children: frame === undefined
            ? _jsx("span", { className: sectionCss.previewFallback, children: pet.displayName.slice(0, 1) })
            : _jsx("img", { className: sectionCss.previewImage, src: frame, alt: "", draggable: false }) }));
}
