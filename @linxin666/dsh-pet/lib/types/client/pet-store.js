import { defineStore } from '@deepseek-ai/dsh-client-store';
export function createPetStore() {
    return defineStore({
        init: () => ({
            snapshot: null,
            pets: [],
            state: 'loading',
            error: null,
            feedback: null,
        }),
        actions: {
            setSnapshot: (draft, snapshot) => {
                if (draft.state === 'ready' && draft.error === null && sameSnapshot(draft.snapshot, snapshot))
                    return;
                draft.snapshot = snapshot;
                draft.state = 'ready';
                draft.error = null;
            },
            setPets: (draft, pets) => {
                draft.pets = pets;
            },
            setState: (draft, state, error) => {
                draft.state = state;
                draft.error = error;
            },
            setFeedback: (draft, feedback) => {
                draft.feedback = feedback;
            },
            setGameplayView: (draft, view) => {
                if (draft.snapshot !== null)
                    draft.snapshot = { ...draft.snapshot, gameplay: view };
            },
        },
    });
}
function sameSnapshot(previous, next) {
    return previous !== null && JSON.stringify(previous) === JSON.stringify(next);
}
