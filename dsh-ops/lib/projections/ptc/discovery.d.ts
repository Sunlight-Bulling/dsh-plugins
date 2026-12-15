import type { JsonSchemaNode } from '../../adapter/dsh/types.js';
import type { ParameterSchema } from '../../capabilities/types.js';
import type { ToolDefinition } from '../../adapter/dsh/types.js';
export declare const DISCOVERY_RAW_NAME = "discover_tool";
export declare const DISCOVERY_DESCRIPTION = "Search the compact OPS tool index and select one exact indexed entry for the next model step. Selection does not execute the tool.";
export declare const DISCOVERY_PARAMETERS: ParameterSchema;
export declare const DISCOVERY_OUTPUT: JsonSchemaNode;
export declare function discoveryDefinition(execute: ToolDefinition['execute']): ToolDefinition;
export declare function requestedIndexQuery(args: unknown): {
    query: string;
    limit: number;
} | undefined;
