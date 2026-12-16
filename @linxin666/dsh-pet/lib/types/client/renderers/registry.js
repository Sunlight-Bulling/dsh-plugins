export class RendererRegistry {
    renderers = new Map();
    register(renderer) {
        this.renderers.set(renderer.id, renderer);
    }
    has(id) {
        return this.renderers.has(id);
    }
    kinds() {
        return [...this.renderers.keys()].sort();
    }
    clear() {
        this.renderers.clear();
    }
    mount(kind, ctx, config) {
        const renderer = this.renderers.get(kind);
        if (renderer === undefined) {
            const note = document.createElement('div');
            note.dataset.dshPetRendererFallback = kind;
            note.textContent = 'Pet renderer "' + kind + '" is not available in this build (supported: ' + this.kinds().join(', ') + ').';
            ctx.container.appendChild(note);
            ctx.onCleanup(() => note.remove());
            return { dispose: () => note.remove() };
        }
        return renderer.mount(ctx, renderer.validateConfig(config));
    }
}
export const defaultPetRendererRegistry = new RendererRegistry();
