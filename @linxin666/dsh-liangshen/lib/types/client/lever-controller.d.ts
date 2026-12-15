/**
 * The controller reads the live session projection and roster; only the
 * restore target is remembered for the current page visit.
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis';
import type { AgentPresetRoster } from '@deepseek-ai/dsh-agent-preset-registry/types';
import type { RemoteResult } from '@deepseek-ai/dsh-api-remotes/client';
import { type SnapshotStore } from '@deepseek-ai/dsh-client-store';
import { type LeverState } from '../core/lever.ts';
import type { LiangShenKey } from './locales.ts';
export type LeverError = {
    kind: 'locked';
} | {
    kind: 'missing';
}
/** A lost Remote answer may follow a committed switch, so timeout ends the busy state. */
 | {
    kind: 'timeout';
} | {
    kind: 'failed';
    reason: string;
};
export declare const SELECT_TIMEOUT_MS = 10000;
/** Registry and plugin settings can both change the roster this lever reads. */
export declare const ROSTER_SETTINGS_ENTRY_IDS: readonly string[];
export interface LeverSnapshot {
    state: LeverState;
    restoreLabel: string;
    busy: boolean;
    error?: LeverError;
    burst: number;
}
export interface AgentPresetRemote {
    list(): Promise<RemoteResult<AgentPresetRoster>>;
    select(sessionId: string, agentPreset: string): Promise<RemoteResult<string>>;
}
export interface LeverFace {
    store: SnapshotStore<LeverSnapshot>;
    pull: () => void;
    push: () => void;
    t: (key: LiangShenKey, vars?: Record<string, string | number>) => string;
}
export declare class LeverController {
    private readonly ctx;
    private readonly store;
    /**
     * Resolve services defensively: an uninjected service must leave the lever
     * inert instead of taking down the plugin.
     */
    private readonly sessions;
    private readonly remote;
    private rows;
    private previous;
    private loading;
    private readonly selectTimeoutMs;
    private readonly disposers;
    private cachedFace;
    /** Cache the translator only after a successful lookup so a late locale can bind. */
    private cachedTranslate;
    constructor(ctx: ClientContext, options?: LeverControllerOptions);
    snapshot(): SnapshotStore<LeverSnapshot>;
    start(): void;
    dispose(): void;
    face(): LeverFace;
    private translate;
    load(): Promise<void>;
    refresh(): void;
    private restoreLabelOf;
    private toggle;
    private detectPreset;
    private rememberPrevious;
    private facts;
    private currentSessionId;
    private currentSession;
    private labelOf;
}
export interface LeverControllerOptions {
    selectTimeoutMs?: number;
}
