export type StatusScene = 'prepare' | 'waiting' | 'thinking' | 'review' | 'toolResult' | 'done' | 'failed' | 'toolFailed' | 'maxTokens' | 'interrupted' | 'blocked';
export declare const STATUS_ROTATE_MS = 4000;
export declare const STATUS_POOLS: Readonly<Record<StatusScene, readonly string[]>>;
export type ToolCategory = 'read' | 'write' | 'edit' | 'shell' | 'grep' | 'find' | 'ls' | 'webSearch' | 'webFetch' | 'mcp' | 'memory' | 'subagent' | 'todo' | 'browser' | 'git' | 'ask' | 'generic';
export declare const STATUS_SCENES: readonly StatusScene[];
export declare const TOOL_CATEGORIES: readonly ToolCategory[];
export declare function toolCategory(toolName: string): ToolCategory;
export declare const TOOL_POOLS: Readonly<Record<ToolCategory, readonly string[]>>;
export declare const TOOL_REMAINING_POOL: readonly string[];
export declare function toolArgHint(toolName: string, argumentsJson: string): string | undefined;
export declare class StatusVoice {
    private readonly pools;
    private readonly rotateMs;
    private readonly counters;
    private lastScene;
    private lastLine;
    private lastLineAt;
    constructor(pools?: VoicePoolsProvider, rotateMs?: number);
    private draw;
    private voice;
    private scenePool;
    scene(scene: StatusScene, nowMs: number): string;
    tool(toolName: string, displayName: string, hint: string | undefined, nowMs: number): string;
    toolRemaining(count: number, nowMs: number): string;
}
export type WhisperResult = 'pass' | 'fail' | 'done';
export type WhisperCategory = 'thinking' | 'writing' | 'reading' | 'editing' | 'running' | 'searching' | 'git' | 'delegating' | 'browsing' | 'generic';
export declare const WHISPER_CATEGORIES: readonly WhisperCategory[];
export declare const WHISPER_RESULTS: readonly WhisperResult[];
export declare const WHISPER_COOLDOWN_MS = 9000;
export declare const WHISPER_RESULT_COOLDOWN_MS = 5000;
export declare const WHISPER_TTL_MS = 8000;
export declare function whisperCategoryOf(tool: ToolCategory): WhisperCategory;
export declare function looksLikeTestTool(name: string, argumentsText: string | undefined): boolean;
export declare const WHISPER_CATEGORY_POOLS: Readonly<Record<WhisperCategory, readonly string[]>>;
export declare const WHISPER_RESULT_POOLS: Readonly<Record<WhisperResult, readonly string[]>>;
export interface VoicePackOverrides {
    status?: Partial<Record<StatusScene, readonly string[]>>;
    tools?: Partial<Record<ToolCategory, readonly string[]>>;
    toolRemaining?: readonly string[];
    whispers?: {
        categories?: Partial<Record<WhisperCategory, readonly string[]>>;
        results?: Partial<Record<WhisperResult, readonly string[]>>;
    };
}
export type VoicePoolsProvider = () => VoicePackOverrides;
export declare const BUILTIN_VOICE_PACK: VoicePackOverrides;
export declare class WhisperEngine {
    private readonly pools;
    private readonly categoryCooldownMs;
    private readonly resultCooldownMs;
    private readonly categoryCursor;
    private readonly resultCursor;
    private lastWhisperAt;
    constructor(pools?: VoicePoolsProvider, categoryCooldownMs?: number, resultCooldownMs?: number);
    private categoryPool;
    private resultPool;
    feed(category: WhisperCategory, nowMs: number): string | undefined;
    result(kind: WhisperResult, nowMs: number): string | undefined;
    private speak;
}
//# sourceMappingURL=chatter.d.ts.map