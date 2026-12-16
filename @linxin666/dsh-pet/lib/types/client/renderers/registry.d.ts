import type { PetRenderer, PetRendererContext, PetRendererHandle } from '../../contracts/renderer.ts';
export declare class RendererRegistry {
    private readonly renderers;
    register(renderer: PetRenderer): void;
    has(id: string): boolean;
    kinds(): string[];
    clear(): void;
    mount(kind: string, ctx: PetRendererContext, config: unknown): PetRendererHandle;
}
export declare const defaultPetRendererRegistry: RendererRegistry;
//# sourceMappingURL=registry.d.ts.map