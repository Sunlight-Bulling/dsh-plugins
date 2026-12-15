import type { ProposedTool } from './wizard-parse.js';
/** Where a catalog document resolves to. */
export interface CatalogTarget {
    relative: string;
    absolute: string;
}
/** One refusal, in the shape the caller reports instead of throwing at the page. */
export interface CatalogRefusal {
    reason: string;
}
/**
 * Resolve the row's `toolIndexFile` against the DSH home.
 *
 * The same rules the reader applies, checked before a write instead of after: the
 * path is relative, has no empty or `..` segment, and cannot leave the home. A
 * configured value that fails here means the reader would refuse the file too, so
 * writing it would only produce a warning on the next mount.
 * @param userFile - the configured value.
 * @param home - the DSH home.
 * @returns the resolved target, or the reason it cannot be used.
 */
export declare function resolveCatalogTarget(userFile: string | undefined, home: string): CatalogTarget | CatalogRefusal;
/**
 * Render the catalog document for accepted entries.
 * @param tools - the entries to write, already reduced to their allowed keys.
 * @returns the JSON text, newline-terminated.
 */
export declare function catalogDocument(tools: readonly ProposedTool[]): string;
/**
 * Write one file atomically: temporary sibling, then rename.
 *
 * A half-written catalog would be refused by the parser and degrade the whole row to
 * the bundled document, so the rename is what makes the write all-or-nothing.
 *
 * The literal path check in `resolveCatalogTarget` cannot see a symlink: a directory
 * under the home that points elsewhere would put the temporary file — and the rename
 * that follows it — outside the home, which is exactly the boundary the reader
 * enforces with `realpath`. The same boundary is therefore re-checked here, against
 * the resolved parent, after the directory exists.
 * @param absolute - the target file.
 * @param text - the exact contents.
 * @param root - the directory the write must stay inside; omitted by fixtures only.
 */
export declare function writeCatalogAtomic(absolute: string, text: string, root?: string): void;
/**
 * Read the current document, if any.
 * @param absolute - the target file.
 * @returns the text, or undefined when the file does not exist.
 */
export declare function readCatalog(absolute: string): string | undefined;
