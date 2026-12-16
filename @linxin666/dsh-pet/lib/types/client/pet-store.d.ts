import type { EngineStoreHandle, EngineStoreInstance } from '@deepseek-ai/dsh-client-store';
import type { PetGameplayStateView, PetStateView } from '../service.ts';
import type { PetInteraction } from '../affinity.ts';
import type { PetDefinition } from '../registry.ts';
export interface PetFeedback {
    text: string;
    kind: PetInteraction | 'none';
    at: number;
}
export interface PetUiState {
    snapshot: PetStateView | null;
    pets: PetDefinition[];
    state: 'loading' | 'ready' | 'error';
    error: string | null;
    feedback: PetFeedback | null;
}
export type PetUiActions = {
    setSnapshot: (draft: PetUiState, snapshot: PetStateView) => void;
    setPets: (draft: PetUiState, pets: PetDefinition[]) => void;
    setState: (draft: PetUiState, state: PetUiState['state'], error: string | null) => void;
    setFeedback: (draft: PetUiState, feedback: PetFeedback | null) => void;
    setGameplayView: (draft: PetUiState, view: PetGameplayStateView) => void;
};
export declare function createPetStore(): EngineStoreHandle<PetUiState, PetUiActions>;
export type { PetInteraction };
export type PetStoreInstance = EngineStoreInstance<PetUiState, PetUiActions>;
//# sourceMappingURL=pet-store.d.ts.map