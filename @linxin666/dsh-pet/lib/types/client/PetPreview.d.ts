import type { PetDefinition } from '../registry.ts';
export type PetPreviewDefinition = Pick<PetDefinition, 'id' | 'displayName'> & Partial<Pick<PetDefinition, 'renderer' | 'cell' | 'columns' | 'atlasRows' | 'atlasUrl' | 'frames2d'>>;
export declare function PetPreview(props: {
    pet: PetPreviewDefinition;
}): import("react").JSX.Element;
//# sourceMappingURL=PetPreview.d.ts.map