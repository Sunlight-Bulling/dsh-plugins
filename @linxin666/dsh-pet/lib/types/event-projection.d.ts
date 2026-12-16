import type { AssistantStreamFrame } from '@deepseek-ai/dsh-agent';
import type { SessionEvent } from '@deepseek-ai/dsh-session';
import type { PetStateInput } from './state.ts';
import { StatusVoice, WhisperEngine, type VoicePoolsProvider } from './chatter.ts';
export interface ActivityStatusEventLike {
    phase?: string;
    line?: string;
    phrase?: string;
}
export interface ProjectionRuntime {
    activeTools: Set<string>;
    testCalls: Set<string>;
    officialEventsSeen: boolean;
    stepHadFailure: boolean;
    voice: StatusVoice;
    whispers: WhisperEngine;
}
export interface PetActivityTransition {
    input: PetStateInput;
    completedTurn?: number;
    whisper?: string;
}
export declare function emptyProjectionRuntime(pools?: VoicePoolsProvider): ProjectionRuntime;
export declare function isActivityPhase(phase: string): phase is PetStateInput['phase'];
export declare function projectOfficialEvent(event: SessionEvent, runtime: ProjectionRuntime, nowMs?: number): PetActivityTransition | undefined;
export declare function projectAssistantStreamFrame(frame: AssistantStreamFrame, runtime: ProjectionRuntime, nowMs?: number): PetActivityTransition | undefined;
//# sourceMappingURL=event-projection.d.ts.map