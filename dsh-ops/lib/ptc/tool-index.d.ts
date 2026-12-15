export interface ToolIndexConfig {
    userFile?: string;
    /**
     * Optional fallback channel for an unreadable user catalog.
     *
     * When provided, a user catalog that cannot be read, parsed or trusted is
     * reported here and the bundled catalog is returned alone; when absent, the
     * error propagates. The caller decides, because only it knows whether losing the
     * whole directory is worse than losing the operator's extra entries.
     */
    onUserError?: (reason: string) => void;
}
/**
 * Which trust domain a catalog entry came from.
 *
 * 'ops' means the entry ships with this package (catalogs/ops-tools.json);
 * 'user' means it was read from a file under the DSH home. The distinction stays
 * load-bearing even though the prompt directory no longer filters on it: a user
 * file holds data that anything able to write the DSH home can influence, so user
 * entries reach the directory only as one line of validated single-line printable
 * text whose name and description are still the parsed, bounded values — never as
 * raw file bytes and never as structure. Origin is what lets a later gate say
 * which trust domain a line came from without re-guessing which file it was read
 * from; making the field required means a new construction site cannot silently
 * drop the tag and erase that distinction.
 */
export type IndexedToolSource = 'ops' | 'user';
export interface IndexedTool {
    id: string;
    name: string;
    description: string;
    executor: string;
    /**
     * Which mount point the entry names.
     *
     * 'executor' points at one of this package's own executors and is mounted by OPS.
     * 'host' names a tool another plugin registered with the host: selecting it lifts
     * the PTC surface lock for that name on the next model step, so the host's own
     * schema becomes visible instead of staying hidden behind the directory.
     */
    kind: 'executor' | 'host';
    /** Where the entry came from; the renderer validates user entries before it prints them. */
    source: IndexedToolSource;
}
export interface ToolIndex {
    entries: readonly IndexedTool[];
    sourceCount: number;
}
/** Every executor a catalog entry may name, in the order the registry declares them. */
export declare const CATALOG_EXECUTORS: readonly string[];
/**
 * Whether one value is a valid catalog name or description.
 *
 * Exported for the catalog wizard, which validates a model's proposal with the same
 * grammar the reader will apply to the written file; a second copy of these limits
 * would let the wizard accept a line the row then refuses as a whole document.
 * @param value - the proposed value.
 * @param max - that field's character limit.
 * @returns true when the value may enter a catalog.
 */
export declare function isCatalogText(value: unknown, max: number): value is string;
/**
 * The one id grammar for a catalog entry.
 *
 * Three surfaces accept an id: the catalog parser, the "id:" prefix of
 * ops_discover_tool and ops_tool_info. They used to carry three copies of this
 * literal; one exported source keeps them from drifting, which would otherwise
 * let discovery accept an id the parser rejects (or the reverse).
 */
export declare const INDEXED_TOOL_ID: RegExp;
/** Narrow an unknown value to an id this catalog and its lookups both accept. */
export declare function isIndexedToolId(value: unknown): value is string;
/**
 * The grammar a host entry's target must satisfy.
 *
 * A host entry names a tool some other plugin registered, so it has to accept the
 * host's own spelling (letters, digits, `_`, `-`, `.`). Two names are refused
 * regardless: `run_code` is the PTC presentation transport and `ops_` names belong
 * to this package — a catalog must never be able to address either.
 */
export declare const HOST_TOOL_NAME: RegExp;
/** Narrow an unknown value to a host tool name this catalog accepts. */
export declare function isHostToolName(value: unknown): value is string;
/**
 * Parse one catalog document.
 *
 * 'label' names the document in every error (the caller knows whether it is the
 * bundled or the user file); 'origin' is stamped onto every entry so downstream
 * code can separate OPS-authored entries from user JSON without re-guessing which
 * file an entry came from. Every field is validated before it can reach a prompt
 * or a search result, and any violation throws: whether a bad user catalog
 * degrades to the bundled one or aborts the mount is the caller's decision.
 */
export declare function parseToolIndex(value: unknown, label: string, origin?: IndexedToolSource): IndexedTool[];
/**
 * Load the bundled catalog, optionally followed by a user catalog.
 *
 * The bundled file is tagged source:'ops' on every branch, including the
 * no-user-file branch that used to return untagged entries. Both branches carry
 * the tag, so a consumer can always tell the two trust domains apart; the prompt
 * directory renders both, and it is the parser (one printable line per entry,
 * bounded name and description) rather than a source filter that keeps a user
 * entry from forging directory structure or speaking as an instruction. A user
 * catalog still appends entries that stay searchable and selectable by exact id.
 */
export declare function loadToolIndex(config?: ToolIndexConfig): ToolIndex;
export declare function searchToolIndex(index: ToolIndex, query: string, limit?: number): IndexedTool[];
