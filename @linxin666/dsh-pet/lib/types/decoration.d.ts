import type { DecorationManifestParse } from './contracts/status-decoration.ts';
export declare const DECORATION_CELL_MAX = 256;
export declare const DECORATION_COLUMNS_MAX = 16;
export declare const DECORATION_DURATION_MAX_MS = 2000;
export declare const DECORATION_ENTRY_EXTENSIONS: readonly [".webp", ".png"];
export declare const DECORATION_DISPLAY_NAME_MAX = 64;
export declare const KNOWN_DECORATION_TOP_LEVEL: Set<string>;
export declare function safeDecorationEntry(raw: unknown): string | undefined;
export declare function parseDecorationManifest(raw: unknown, source?: string): DecorationManifestParse;
//# sourceMappingURL=decoration.d.ts.map