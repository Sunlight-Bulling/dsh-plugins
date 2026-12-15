/** One tool the wizard may propose: a name the profile already publishes. */
export interface HostTool {
    name: string;
    description: string;
}
/** The first sentence of a description, bounded to the catalog limit. */
export declare function firstSentence(text: string, limit?: number): string;
/**
 * Reduce the registry to the tools a catalog may describe.
 *
 * `ops_*` names belong to this package and `run_code` is the presentation
 * transport: a host entry may address neither, so neither is offered.
 * @param definitions - every definition the host registry reports.
 * @returns the enumerable tools, deduplicated and sorted by name.
 */
export declare function enumerableHostTools(definitions: readonly {
    name: string;
    description?: string;
}[]): HostTool[];
