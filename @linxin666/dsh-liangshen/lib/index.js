import { fileURLToPath, pathToFileURL } from "node:url";
import z from "@deepseek-ai/schemastery";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
//#region src/composition.ts
/**
* Parse only the YAML subset used by the bundled preset. Unsupported
* constructs fail closed, and relative module names resolve against the
* preset directory so the registry mounts them from this package.
*/
var CompositionError = class extends Error {
	constructor(message) {
		super(message);
		this.name = "CompositionError";
	}
};
const BLANK_OR_COMMENT_RE = /^[ \t]*(?:#.*)?$/;
const INTEGER_RE = /^[+-]?\d+$/;
const FLOAT_RE = /^[+-]?(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?$/;
function indentOf(line) {
	const match = /^ */.exec(line);
	return match === null ? 0 : match[0].length;
}
/** Tabs are invalid structural indentation; block-scalar content is verbatim. */
function significantIndent(line, lineNumber) {
	const leading = /^[ \t]*/.exec(line)?.[0] ?? "";
	if (leading.includes("	")) throw new CompositionError(`line ${String(lineNumber)}: tabs must not be used for indentation`);
	return leading.length;
}
function skipInsignificant(cursor) {
	while (cursor.index < cursor.lines.length && BLANK_OR_COMMENT_RE.test(cursor.lines[cursor.index] ?? "")) cursor.index += 1;
}
function isSequenceEntry(line, indent) {
	if (line[indent] !== "-") return false;
	return line.length === indent + 1 || line[indent + 1] === " ";
}
function closingQuote(text) {
	const quote = text[0];
	for (let index = 1; index < text.length; index += 1) {
		const char = text[index];
		if (quote === "\"" && char === "\\") {
			index += 1;
			continue;
		}
		if (quote === "'" && char === "'" && text[index + 1] === "'") {
			index += 1;
			continue;
		}
		if (char === quote) return index;
	}
	return -1;
}
function unquote(text) {
	const trimmed = text.trim();
	if (trimmed.startsWith("\"")) {
		const end = closingQuote(trimmed);
		if (end !== trimmed.length - 1) throw new CompositionError(`unterminated double-quoted scalar: ${trimmed}`);
		return trimmed.slice(1, end).replace(/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)/g, (_, escape) => {
			switch (escape[0]) {
				case "n": return "\n";
				case "t": return "	";
				case "r": return "\r";
				case "0": return "\0";
				case "u":
				case "x": return String.fromCharCode(Number.parseInt(escape.slice(1), 16));
				default: return escape;
			}
		});
	}
	if (trimmed.startsWith("'")) {
		const end = closingQuote(trimmed);
		if (end !== trimmed.length - 1) throw new CompositionError(`unterminated single-quoted scalar: ${trimmed}`);
		return trimmed.slice(1, end).replaceAll("''", "'");
	}
	return trimmed;
}
function matchKeyEntry(text) {
	if (text.startsWith("'") || text.startsWith("\"")) {
		const end = closingQuote(text);
		if (end === -1) return void 0;
		const after = text.slice(end + 1).trimStart();
		if (!after.startsWith(":")) return void 0;
		return {
			key: unquote(text.slice(0, end + 1)),
			rest: after.slice(1).trim()
		};
	}
	for (let index = 0; index < text.length; index += 1) {
		const char = text[index];
		if (char === "#" && index > 0 && text[index - 1] === " ") break;
		if (char === ":" && (index + 1 === text.length || text[index + 1] === " ")) return {
			key: text.slice(0, index),
			rest: text.slice(index + 1).trim()
		};
	}
}
function plainScalar(text) {
	const comment = text.indexOf(" #");
	const value = (comment === -1 ? text : text.slice(0, comment)).trim();
	if (value === "" || value === "~" || value === "null" || value === "Null" || value === "NULL") return null;
	if (value === "true" || value === "True" || value === "TRUE") return true;
	if (value === "false" || value === "False" || value === "FALSE") return false;
	if (INTEGER_RE.test(value)) return Number(value);
	if (FLOAT_RE.test(value)) return Number(value);
	return value;
}
/** Nested flow collections are outside the supported subset and fail closed. */
function flowSequence(text) {
	const end = text.lastIndexOf("]");
	if (end === -1) throw new CompositionError(`unterminated flow sequence: ${text}`);
	const tail = text.slice(end + 1).trim();
	if (tail !== "" && !tail.startsWith("#")) throw new CompositionError(`unexpected content after a flow sequence: ${tail}`);
	const body = text.slice(1, end);
	if (body.trim() === "") return [];
	const items = [];
	for (const raw of body.split(",")) {
		const item = raw.trim();
		if (item === "") throw new CompositionError(`empty item in a flow sequence: ${text}`);
		if (item.startsWith("[") || item.startsWith("{")) throw new CompositionError(`nested flow collections are not supported: ${item}`);
		items.push(inlineScalar(item));
	}
	return items;
}
function inlineScalar(text) {
	const value = text.trim();
	if (value.startsWith("!!js")) {
		const expression = value.slice(4).trim();
		if (expression === "") throw new CompositionError("!!js requires an expression");
		return { __jsExpr: unquote(expression) };
	}
	if (value.startsWith("'") || value.startsWith("\"")) {
		const end = closingQuote(value);
		if (end === -1) throw new CompositionError(`unterminated quoted scalar: ${value}`);
		const tail = value.slice(end + 1).trim();
		if (tail !== "" && !tail.startsWith("#")) throw new CompositionError(`unexpected content after a quoted scalar: ${tail}`);
		return unquote(value.slice(0, end + 1));
	}
	if (value.startsWith("[")) return flowSequence(value);
	if (value.startsWith("{")) throw new CompositionError(`flow mappings are not supported: ${value}`);
	if (value.startsWith("|") || value.startsWith(">")) throw new CompositionError(`block scalars need their own line: ${value}`);
	if (value.startsWith("!") || value.startsWith("&") || value.startsWith("*")) throw new CompositionError(`unsupported YAML node: ${value}`);
	return plainScalar(value);
}
function blockScalar(cursor, parentIndent, header) {
	const style = header[0];
	const indicators = header.slice(1).split("#")[0]?.trim() ?? "";
	let explicitIndent;
	let chomp = "clip";
	for (const char of indicators) if (char === "-") chomp = "strip";
	else if (char === "+") chomp = "keep";
	else if (char >= "1" && char <= "9") explicitIndent = Number(char);
	else throw new CompositionError(`unsupported block scalar header: ${header}`);
	const body = [];
	let blockIndent;
	let trailing = 0;
	while (cursor.index < cursor.lines.length) {
		const line = cursor.lines[cursor.index] ?? "";
		if (line.trim() === "") {
			body.push("");
			trailing += 1;
			cursor.index += 1;
			continue;
		}
		const indent = indentOf(line);
		if (indent <= parentIndent) break;
		if (blockIndent === void 0) blockIndent = explicitIndent === void 0 ? indent : parentIndent + explicitIndent;
		if (indent < blockIndent) break;
		body.push(line.slice(blockIndent));
		trailing = 0;
		cursor.index += 1;
	}
	const lines = body.slice(0, body.length - trailing);
	if (style === ">") {
		let folded = "";
		let blank = 0;
		let started = false;
		for (const line of lines) {
			if (line === "") {
				blank += 1;
				continue;
			}
			if (!started) {
				folded = line;
				started = true;
				blank = 0;
				continue;
			}
			folded += blank === 0 ? " " + line : "\n".repeat(blank) + line;
			blank = 0;
		}
		if (chomp === "strip") return folded;
		if (chomp === "keep") return folded + "\n".repeat(trailing + 1);
		return folded === "" ? "" : folded + "\n";
	}
	const text = lines.join("\n");
	if (chomp === "strip") return text;
	if (chomp === "keep") return text + "\n".repeat(trailing + 1);
	return text === "" ? "" : text + "\n";
}
function parseValue(cursor, parentIndent, rest) {
	if (rest !== "") {
		if (rest.startsWith("|") || rest.startsWith(">")) return blockScalar(cursor, parentIndent, rest);
		return inlineScalar(rest);
	}
	skipInsignificant(cursor);
	const line = cursor.lines[cursor.index];
	if (line === void 0 || indentOf(line) <= parentIndent) return null;
	return parseNode(cursor, parentIndent + 1);
}
function parseMap(cursor, indent) {
	const map = {};
	while (true) {
		skipInsignificant(cursor);
		const line = cursor.lines[cursor.index];
		if (line === void 0) break;
		const lineIndent = significantIndent(line, cursor.index + 1);
		if (lineIndent < indent) break;
		if (lineIndent > indent) throw new CompositionError(`line ${String(cursor.index + 1)}: unexpected indentation`);
		if (isSequenceEntry(line, indent)) break;
		const entry = matchKeyEntry(line.slice(indent));
		if (entry === void 0) throw new CompositionError(`line ${String(cursor.index + 1)}: expected "key: value", got "${line.trim()}"`);
		if (Object.hasOwn(map, entry.key)) throw new CompositionError(`line ${String(cursor.index + 1)}: duplicate key "${entry.key}"`);
		cursor.index += 1;
		Object.defineProperty(map, entry.key, {
			value: parseValue(cursor, indent, entry.rest),
			enumerable: true,
			writable: true,
			configurable: true
		});
	}
	return map;
}
function parseSequence(cursor, indent) {
	const items = [];
	while (true) {
		skipInsignificant(cursor);
		const line = cursor.lines[cursor.index];
		if (line === void 0) break;
		if (significantIndent(line, cursor.index + 1) !== indent || !isSequenceEntry(line, indent)) break;
		const rest = line.slice(indent + 1);
		const content = rest.trimStart();
		if (content === "") {
			cursor.index += 1;
			skipInsignificant(cursor);
			const nested = cursor.lines[cursor.index];
			const nestedIndent = nested === void 0 ? -1 : significantIndent(nested, cursor.index + 1);
			items.push(nestedIndent <= indent ? null : parseNode(cursor, indent + 1));
			continue;
		}
		const contentIndent = indent + 1 + (rest.length - content.length);
		if (matchKeyEntry(content) !== void 0) {
			cursor.lines[cursor.index] = " ".repeat(contentIndent) + content;
			items.push(parseMap(cursor, contentIndent));
			continue;
		}
		cursor.index += 1;
		items.push(parseValue(cursor, indent, content));
	}
	return items;
}
function parseNode(cursor, minIndent) {
	skipInsignificant(cursor);
	const line = cursor.lines[cursor.index];
	if (line === void 0) return null;
	const indent = significantIndent(line, cursor.index + 1);
	if (indent < minIndent) return null;
	return isSequenceEntry(line, indent) ? parseSequence(cursor, indent) : parseMap(cursor, indent);
}
function readYaml(text) {
	const cursor = {
		lines: (text.startsWith("﻿") ? text.slice(1) : text).split("\n"),
		index: 0
	};
	const value = parseNode(cursor, 0);
	skipInsignificant(cursor);
	const extra = cursor.lines[cursor.index];
	if (extra !== void 0) throw new CompositionError(`line ${String(cursor.index + 1)}: unexpected content "${extra.trim()}"`);
	return value;
}
function asRow(value, at) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) throw new CompositionError(`${at} is not a plugin row (expected a map with a "name")`);
	const row = value;
	if (typeof row.name !== "string" || row.name === "") throw new CompositionError(`${at} names no plugin (a "name" string is required)`);
	return row;
}
function absolutizeRows(rows, baseDir, at = "row") {
	return rows.map((row, index) => {
		const label = `${at} ${String(index + 1)}`;
		const checked = asRow(row, label);
		const name = checked.name ?? "";
		const out = { ...checked };
		if (name.startsWith("./") || name.startsWith("../")) out.name = pathToFileURL(resolve(baseDir, name)).href;
		if (checked.group === true) {
			if (!Array.isArray(checked.config)) throw new CompositionError(`group ${label} must hold a list of plugin rows`);
			out.config = absolutizeRows(checked.config, baseDir, `${label} group`);
		}
		return out;
	});
}
function readCompositionRows(text, baseDir) {
	const value = readYaml(text);
	if (!Array.isArray(value)) throw new CompositionError("agent.cordis.yml must be a top-level list of plugin rows");
	return absolutizeRows(value, baseDir);
}
function readPresetMetadata(text) {
	const value = readYaml(text);
	if (typeof value !== "object" || value === null || Array.isArray(value)) throw new CompositionError("preset.yml must be a mapping");
	const record = value;
	const metadata = {};
	for (const key of ["name", "description"]) {
		const field = record[key];
		if (field === void 0 || field === null) continue;
		if (typeof field !== "string" || field.includes("\n")) throw new CompositionError(`preset.yml: ${key} must be a single-line string`);
		metadata[key] = field;
	}
	const order = record["order"];
	if (order !== void 0 && order !== null) {
		if (typeof order !== "number" || !Number.isFinite(order)) throw new CompositionError("preset.yml: order must be a number");
		metadata.order = order;
	}
	return metadata;
}
function readPresetDefinition(id, dir) {
	const read = (name) => {
		try {
			return readFileSync(join(dir, name), "utf8");
		} catch (error) {
			throw new CompositionError(`${name} is unreadable: ${error instanceof Error ? error.message : String(error)}`);
		}
	};
	return {
		id,
		...readPresetMetadata(read("preset.yml")),
		plugins: readCompositionRows(read("agent.cordis.yml"), dir)
	};
}
function parsePagedToolPatterns(text) {
	if (text === void 0) return void 0;
	const entries = text.split(",").map((entry) => entry.trim()).filter((entry) => entry !== "");
	if (entries.length === 0) return void 0;
	return entries.every((entry) => /^[^*]+\*$/.test(entry)) ? entries : void 0;
}
/**
* `presentation` also selects the PTC executor row; native mode disables it so
* the assembled roster remains the only surface.
*/
function overrideTargets(overrides) {
	const paged = parsePagedToolPatterns(overrides.pagedToolPatterns);
	const pagedPatch = () => paged === void 0 ? {} : { pagedToolPatterns: [...paged] };
	const idlePatch = () => overrides.idleReclaimSteps === void 0 ? {} : { idleReclaimSteps: overrides.idleReclaimSteps };
	return [
		["tool-catalog", {
			...overrides.presentation === void 0 ? {} : { presentation: overrides.presentation },
			...pagedPatch(),
			...idlePatch()
		}],
		["tool-activate", {
			...pagedPatch(),
			...idlePatch()
		}],
		["working-context", {
			...pagedPatch(),
			...idlePatch()
		}],
		["minimal-prompt", { ...overrides.dispatcher === void 0 ? {} : { dispatcher: overrides.dispatcher } }]
	];
}
/** Touch only existing rows; unset fields write no key so shipped values survive. */
function applyPresetOverrides(rows, overrides) {
	const table = overrideTargets(overrides);
	return rows.map((row) => {
		const id = row.id;
		if ((id === "tool-registry-ptc" || id === "tool-executor-ptc") && overrides.presentation !== void 0) return {
			...row,
			disabled: overrides.presentation !== "ptc"
		};
		const target = table.find(([targetId]) => targetId === id);
		if (target === void 0) return row;
		const [, patch] = target;
		if (Object.keys(patch).length === 0) return row;
		const config = row.config;
		if (typeof config !== "object" || config === null || Array.isArray(config)) return row;
		return {
			...row,
			config: {
				...config,
				...patch
			}
		};
	});
}
//#endregion
//#region src/core/lever.ts
const LIANGSHEN_PRESET_ID = "liangshen";
//#endregion
//#region src/mount-once.ts
/**
* Keeps one live mount per package while preserving a mount refused during an overlapping reload.
* A refused live fiber waits for the holder and replays unless its own fiber disposes first.
* MOUNTED is a cross-repository Set contract; WAITERS is additive and tolerates foreign MOUNTED values.
* Global symbols let npm and linked copies share one verdict.
*/
/** Cross-repository contract: package names currently mounted; the value must remain a Set. */
const MOUNTED = Symbol.for("dsh-web.mounted-plugins");
/** Additive key for mounts waiting on a live holder. */
const WAITERS = Symbol.for("dsh-web.mounted-plugins.waiters");
/**
* Repairs a foreign MOUNTED value to a Set so an incompatible build cannot break every family mount.
*/
function mountedSet() {
	const registry = globalThis;
	const existing = registry[MOUNTED];
	if (existing instanceof Set) return existing;
	const created = /* @__PURE__ */ new Set();
	registry[MOUNTED] = created;
	return created;
}
function mountWaiters() {
	const registry = globalThis;
	return registry[WAITERS] ??= /* @__PURE__ */ new Map();
}
/** Wraps apply so one package name is live at a time; refused mounts wait for release unless their fiber disposes first. */
function mountOnce(packageName, fn) {
	const mount = (...args) => {
		const mounted = mountedSet();
		const ctx = args[0];
		if (mounted.has(packageName)) {
			const waiters = mountWaiters();
			const queue = waiters.get(packageName) ?? [];
			let alive = true;
			const pending = { run: () => {
				if (alive) mount(...args);
			} };
			queue.push(pending);
			waiters.set(packageName, queue);
			ctx?.effect?.(() => () => {
				alive = false;
				const index = queue.indexOf(pending);
				if (index >= 0) queue.splice(index, 1);
			});
			if (!alive) {
				const index = queue.indexOf(pending);
				if (index >= 0) queue.splice(index, 1);
			}
			return;
		}
		mounted.add(packageName);
		let released = false;
		const release = () => {
			if (released) return;
			released = true;
			mounted.delete(packageName);
			const waiters = mountWaiters();
			const queue = waiters.get(packageName);
			if (queue === void 0) return;
			waiters.delete(packageName);
			for (const waiter of queue.splice(0)) queueMicrotask(() => {
				try {
					waiter.run();
				} catch {}
			});
		};
		try {
			ctx?.effect?.(() => release);
			return fn(...args);
		} catch (error) {
			release();
			throw error;
		}
	};
	return mount;
}
//#endregion
//#region src/index.ts
/**
* Declare the bundled preset to the registry and re-declare it after settings
* writes. The declaration disposer belongs to this plugin, and the optional
* announcement stays off by default.
*/
const name = "liangshen";
const LIANGSHEN_SETTINGS_NAMESPACE = "liangshen";
const inject = ["systemPrompt"];
const PRESENTATION_OPTIONS = ["ptc", "native"];
const Config = z.object({
	enabled: z.boolean().default(true).volatile(),
	announceToAgent: z.boolean().default(false).volatile(),
	presentation: z.union([...PRESENTATION_OPTIONS, z.transform("both", () => "ptc").deprecated().hidden()]).default("ptc").volatile(),
	dispatcher: z.boolean().default(true).volatile(),
	pagedToolPatterns: z.string().default("").volatile(),
	idleReclaimSteps: z.number().min(0).default(0).volatile()
});
const DEFAULT_CONFIG = {
	enabled: true,
	announceToAgent: false,
	presentation: "ptc",
	dispatcher: true,
	pagedToolPatterns: "",
	idleReclaimSteps: 0
};
/** Read volatile references through `get()`; plain values pass through. */
function readField(field, fallback) {
	if (field === void 0 || field === null) return fallback;
	const ref = field;
	const value = typeof ref.get === "function" ? ref.get() : field;
	return value === void 0 ? fallback : value;
}
function resolveConfig(config) {
	const rawPresentation = readField(config?.presentation, DEFAULT_CONFIG.presentation);
	return {
		enabled: readField(config?.enabled, DEFAULT_CONFIG.enabled),
		announceToAgent: readField(config?.announceToAgent, DEFAULT_CONFIG.announceToAgent),
		presentation: rawPresentation === "both" ? "ptc" : rawPresentation,
		dispatcher: readField(config?.dispatcher, DEFAULT_CONFIG.dispatcher),
		pagedToolPatterns: readField(config?.pagedToolPatterns, DEFAULT_CONFIG.pagedToolPatterns),
		idleReclaimSteps: readField(config?.idleReclaimSteps, DEFAULT_CONFIG.idleReclaimSteps)
	};
}
const LIANGSHEN_GUIDANCE = "本机已安装 dsh-liangshen 插件（梁神模式 agent preset）：新建会话的预设选择器中可选「梁神模式」。原理：系统提示词保持极简 persona（minimal-prompt 放行该段与 plan 模式的 plan:policy），persona 内置本模式工作纪律（反思熔断——同一假设推演不超过两轮、缺事实立即闭合思考并调用原生检测工具；行动导向——思考只决定下一步具体操作、不在思考中预演代码实现；并发探索——多处独立检查或搜索在单轮内并发发射多个工具调用；YAGNI/PDCA——单步验证单一假设、不写冗余注释；有界收敛——不无限下钻依赖链、前置检查最多2-3轮后立即收敛并作答或编辑），并在组装时追加工作区目录行 Your working directory is <cwd>.。AGENTS.md 工作区指令默认交还宿主自身的 agent-instructions 行，以 user 角色注入，本插件不追加任何系统提示词段、也不改动 pre-step 的消息批次；可选 instructionSource: system-prompt 才由本插件在组装时读取 AGENTS.md 链并追加 workspace-instructions 段（65536 字节预算，每次组装重读）。wire 呈现由 tool-catalog 按会话一次声明，取值 'ptc'（默认：wire 收拢为唯一的 run_code，其余工具经生成的 SDK 调用）或 'native'（组装出的原生清单，无程序化传输），并可在插件设置界面切换（写入所声明预设的 tool-catalog 行）；未挂载 code runtime 时不做声明，会话运行原生工具面。按需工具族出厂开启（pagedToolPatterns 默认 ['mcp__*', 'browser_*', 'task_board_*', 'team_*', 'squad*', 'ui_*', 'ssh_*']，可在插件设置的「按需工具族」中用逗号分隔的前缀改写）：匹配工具在激活前被作用域级工具限制移出可见面（既不在 wire，也不在生成的 SDK 声明中），目录消息列出常驻工具签名与未激活命名空间摘要，调用 tool_activate({ namespace }) 按需激活（LRU 上限 3 个活跃命名空间，驱逐最久未用）；激活状态从持久会话事件流重建，resume/压缩后自然恢复。可选 idleReclaimSteps（设置「空闲收回步数」，默认 0=不收回）让连续 N 步无成功调用的已激活命名空间过期，但只在下次激活或压缩时延迟收回——这些时机前缀缓存本就要重建，因此不新增任何全量重建；应用前命名空间仍常驻可达，再次调用即续命。关键事实登记簿（fact_register）让模型把硬约束/已确认决策/失败路径登记为单行事实，随 working-context 行每步投射进局部注意力窗口。working-context 插件在 pre-step 注入单行 [Working Context: ...] 就近状态投射（plan 模式、活跃命名空间、进行中 todo、登记事实，全部从事件流折叠，读不到则省略，全部为空则不注入）。历史工具结果修剪为 4096 字符阈值（head 2048 / tail 1024）。文件操作受宿主沙箱约束；shell 在每个平台都挂上游标准 Stdio 栈（POSIX 为 bash，Windows 为 pwsh），带简短描述标题卡片与确定性退出码。真实推理探针通过不等于模式集成通过，更不等于统计效果提升。预设由插件在激活时向 agent-preset registry 直接注册（不写任何预设目录），插件停用即注销；默认预设由用户自行选择。用户提到「梁神模式 / 锚定模式 / anchored standard」时即指本插件，请据此协作。";
const SECTION_ORDER = 150;
function bundledPresetDir() {
	return fileURLToPath(new URL("../presets/liangshen/", import.meta.url));
}
function declaration(base, values) {
	return {
		...base,
		plugins: applyPresetOverrides(base.plugins, values)
	};
}
const apply = mountOnce("@linxin666/dsh-liangshen", applyImpl);
function applyImpl(ctx, config) {
	const registryOf = () => {
		try {
			return ctx.get("agentPresets");
		} catch {
			return;
		}
	};
	let release;
	let generation = 0;
	let closed = false;
	let queue = Promise.resolve();
	/** Late-registry recovery acts only after an activation missed the registry. */
	let registryMissing = false;
	/** Cache the parsed preset after a successful read; retry disk after failures. */
	let basePreset;
	const baseDefinition = () => {
		if (basePreset === void 0) basePreset = readPresetDefinition(LIANGSHEN_PRESET_ID, bundledPresetDir());
		return basePreset;
	};
	const warn = (message) => {
		ctx.logger?.warn?.(`dsh-liangshen: ${message}`);
	};
	const undeclare = async () => {
		const dispose = release;
		release = void 0;
		if (dispose === void 0) return;
		try {
			await dispose();
		} catch (error) {
			warn(`releasing the preset declaration failed: ${error instanceof Error ? error.message : String(error)}`);
		}
	};
	/** Queue declarations and skip superseded generations so a write burst settles on the last value. */
	const declare = () => {
		const target = ++generation;
		queue = queue.then(async () => {
			if (closed || target !== generation) return;
			await undeclare();
			const values = resolveConfig(config);
			if (!values.enabled) {
				registryMissing = false;
				return;
			}
			const registry = registryOf();
			if (registry === void 0) {
				registryMissing = true;
				warn("the agent-preset registry is unavailable; the preset is not declared");
				return;
			}
			try {
				release = await registry.register(declaration(baseDefinition(), values));
				registryMissing = false;
				ctx.logger?.info?.(`liangshen: preset ${LIANGSHEN_PRESET_ID} declared`);
			} catch (error) {
				warn(`declaring the preset failed: ${error instanceof Error ? error.message : String(error)}`);
			}
		}).catch((error) => {
			warn(`preset declaration failed: ${error instanceof Error ? error.message : String(error)}`);
		});
	};
	let disposeSection;
	const rearm = () => {
		disposeSection?.();
		disposeSection = void 0;
		const values = resolveConfig(config);
		if (values.enabled && values.announceToAgent) disposeSection = ctx.systemPrompt.section({
			name: "plugin:dsh-liangshen",
			order: SECTION_ORDER,
			text: LIANGSHEN_GUIDANCE
		});
		declare();
	};
	ctx.on("loader/volatile-update", () => {
		rearm();
	});
	/**
	* Do not hard-inject the registry: a registry-less deployment must still boot.
	* `ctx.inject` repairs only an activation that missed a later publication, and
	* the closed/generation guards prevent duplicate or post-unload declarations.
	*/
	ctx.inject(["agentPresets"], () => {
		if (registryMissing) rearm();
	});
	ctx.effect(() => {
		rearm();
		return async () => {
			disposeSection?.();
			disposeSection = void 0;
			closed = true;
			generation += 1;
			await queue;
			await undeclare();
		};
	}, "dsh-liangshen: preset declaration and announcement");
}
//#endregion
export { Config, DEFAULT_CONFIG, LIANGSHEN_GUIDANCE, LIANGSHEN_SETTINGS_NAMESPACE, PRESENTATION_OPTIONS, apply, bundledPresetDir, inject, name, resolveConfig };
