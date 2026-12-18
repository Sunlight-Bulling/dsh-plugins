# dsh-plugins

存放一些我试用过的 DSH 插件，以及对一些插件做的优化

## 作为 DSH 插件索引源使用

本仓库根目录的 `index.json` 是一份 **format 1 插件索引**，可以直接加进 DSH 的插件发现页：

```text
https://raw.githubusercontent.com/Sunlight-Bulling/dsh-plugins/main/index.json
```

也可以在 DSH 里填 Git 仓库地址（默认读取根目录 `index.json`）：

```text
git+https://github.com/Sunlight-Bulling/dsh-plugins.git
```

用法：打开 **插件（Plugins）**，在 **实验性插件** 下开启 **自定义插件索引（Custom plugin indexes）**，出现 **发现（Discover）** 标签后点 **添加索引源** 填入上面的地址。索引按 desktop / web profile 分了 `desktop`、`web` 两个分类，并用 `official`（官方包）、`adapted`（本地适配）、`local`（本地插件）三个标签区分来源。

索引里每个插件的安装来源有两种：

- **npm**：直接安装 `包名@版本`，与上游发布包逐字节一致（例如 `dsh-skydive`、`dshmarket`、`dsh-connect-trae`）。
- **git**：从本仓库安装，固定到某个 40 位 commit 并带 `path:` 子目录，用于只有本地适配或根本没发布到 npm 的插件（`@dmh2002/dsh-connect-qoder`、`@twinsearth/ai-prison-dsh-plugin`、`dsh-clean-cdisk`、`dsh-routing-suite`）。这类版本与仓库里的目录内容完全一致。

> 注意：git 源要求仓库公开可读。DSH 读取索引源的超时是 15 秒，`raw.githubusercontent.com` 在部分网络下可能超时，此时改用 `git+https://` 地址或镜像。

### 维护索引（每次改动插件都要做）

`index.json` 由脚本生成，不要手改。改完插件目录或 `scripts/index-plugins.json` 后：

```sh
node scripts/build-index.mjs           # 重新生成 index.json
node scripts/build-index.mjs --check   # 确认 index.json 不是旧的（CI/提交前检查）
```

脚本从各插件 `package.json` 读取版本、`engines.dsh`、图标、作者、仓库与主页；npm 源的发布时间来自 `scripts/index-publish-times.json`（离线可复现，升级版本时用 `npm view <包名> time --json` 补一行）；git 源的发布时间与固定 commit 取该目录最后一次提交。

- **新增插件**：把目录放进仓库，在 `scripts/index-plugins.json` 里加一条（标题、简介、分类、来源、标签），重新生成索引。
- **升级插件**：更新目录内容与 `package.json` 版本，必要时更新 `scripts/index-publish-times.json`，重新生成索引。
- **git 源插件**：必须先提交插件目录再生成索引，否则脚本会拒绝（固定 commit 里读不到改动）。

## 已收录插件（2026-12-18，适配 DSH 0.3.0-rc.3）

以下目录为当前 DSH Desktop / Web profile 使用的插件源码（已排除 node_modules、.git 与运行期生成的私有文件），并包含针对 DSH 0.3.0-rc.3 的本地适配。共收录 **27 个插件**：desktop profile 18 个、web profile 9 个。

> 表格可按列筛选：**适用范围** 说明插件属于哪个 profile 及其清单声明的 DSH / Node 版本约束；**适配/状态** 标注是官方兼容版本还是本地适配。

### 桌面端（desktop profile，18 个）

| 插件 | 版本 | 适用范围 | 功能说明 | 适配/状态 |
| --- | --- | --- | --- | --- |
| `@deepseek-ai/dsh-feishu` | 0.3.0-rc.3 | Desktop；官方包，随 0.3.0-rc.3 | 飞书插件：内置官方 lark-cli 及其技能包，在插件页完成账号连接，覆盖文档与知识库、多维表格、消息与群聊、日历、任务、审批等 | 官方版本 |
| `@deepseek-ai/dsh-wecom` | 0.3.0-rc.3 | Desktop；官方包，随 0.3.0-rc.3 | 企业微信插件：内置官方 wecom-cli 及其技能，在插件页完成授权，覆盖通讯录、消息、日程与在线会议、待办、邮件、微盘与文档 | 官方版本 |
| `@deepseek-ai/dsh-subagent-codex` | 0.3.0-rc.2 | Desktop；官方包，随 0.3.0-rc.2 | 基于官方 Codex app-server 协议的一次性 Codex 子代理提供方，用于把任务委派给 Codex | 官方版本 |
| `@dmh2002/dsh-connect-qoder` | 1.27.1 | Desktop；DSH 0.3.0-rc.1–0.3.x（本地适配后） | 把 Qoder（通义灵码国内版/国际版）接入 DSH 作为模型供应商：PAT 多账号池、每日签到、积分读数与模型管理 | 本地适配：peer 放宽至 `>=0.3.0-rc.1 <0.4.0-0`，移除已删除的 `dsh-client-ui-settings-plugins` 引用 |
| `@michengai/dsh-archive-manager` | 1.8.3 | Desktop；DSH >=0.2.2-rc.1 <0.4.0-0 | 归档、恢复、收藏和永久删除会话，并诊断损坏的会话日志 | 升级到兼容版本 |
| `@twinsearth/ai-prison-dsh-plugin` | 2.0.6 | Desktop；DSH >=0.2.2-0 <0.4.0-0（本地回移后） | AI Prison 治理套件：10 个治理工具（等级、状态、看门狗、demo、drill、inspect、verify、repair-tail 等）包装 aiprison CLI，并提供 L0–L5 能力矩阵、审计链状态面板与看门狗 | 本地适配：按上游 v2.0.7 提交回移 `engines.dsh` 与 `exec.agent.session` 会话目录解析（npm 尚无 2.0.7） |
| `dsh-channel-wechat-ilink` | 0.1.42 | Desktop；DSH >=0.2.2-rc.3 <0.4.0 | 把 DSH 接到微信（iLink / ClawBot 通道）：在微信里和本机 Agent 对话，一轮一条完整回答、输入状态与进度提示、图片文件双向收发 | 升级到兼容版本 |
| `dsh-claude-preset` | 1.0.4 | Desktop；Node >=20；官方称兼容 DSH 0.2.2 与 0.3.0（含 rc.3） | Claude Code 智能体预设：把 Claude Code 的系统提示词、11 项核心工具描述（`pwsh`/`bash` 为原生描述追加合并，`glob`/`grep` 保持原生）、Plan Mode 规划结构与 9 段式上下文压缩接入 DSH，同时保留 DSH 原生沙箱策略、扩展工具与运行时上下文；可选关闭或切换压缩模式 | 官方兼容版本（npm 发布，与上游 1.0.4 逐字节一致） |
| `dsh-clean-cdisk` | 1.1.0 | Desktop；DSH >=0.3.0-rc.1 <0.4.0-0 | C 盘容量与垃圾文件监控：侧栏「C 盘清理」面板手动刷新扫描，按安全度分三档；删除前由当前模型逐条复核，只删模型放行项并写删除日志 | 本地插件（link）；本地适配：模型复核请求改用 `RequestUserInput` 形状、识别 `aborted` 终止原因 |
| `dsh-connect-trae` | 4.19.21 | Desktop；Node ^22.19 或 >=24 | 把本机登录的 Trae 模型接入 DSH：国内版与国际版双供应商并行，提供用量/积分概览与每日签到领取 | 官方兼容版本 |
| `dsh-connect-workbuddy` | 5.40.1 | Desktop；DSH >=0.1.7-rc.1 <0.4.0-0 | 把本机登录的 WorkBuddy 模型（国内版与国际版）接入 DSH：逐模型积分倍率、图片输入开关、多账号切换与账号池自动换号、每日签到、输入框胶囊积分读数；5.40.1 修复同 turn 跨 step 的 reasoning 丢失 | 官方兼容版本 |
| `dsh-free-search` | 1.2.2 | Desktop；DSH >=0.2.1-rc.2 <0.4.0-0 | 免费多引擎网页搜索 provider：内置 46 个引擎（Bing、DuckDuckGo、SearXNG、Exa、Tavily、Firecrawl、Brave 等，多数免 key），注册进 `ctx.web` 供 `web_search` 使用，支持网页设置页切换引擎与一键测试 | 升级到兼容版本；desktop profile 中当前为禁用状态（`disabled: true`） |
| `dsh-mobile-plugin` | 0.5.191 | Desktop；DSH >=0.2.0-0 或 ^0.3.0-0 | DSH 移动端配套（desktop profile 构建）：提供 Mobile API（`/api/mobile/v1`）与中继客户端，让手机 App 连接桌面端 DSH | 插件自身自动更新器升至 0.5.191 |
| `dsh-ops` | 0.5.8 | Desktop；仅 DSH 0.3.0-alpha.1 / rc.1 / rc.2 / rc.3；Node ^24.22.3 | 原生文件与 PTC 工具（Windows x64、Linux x64、macOS arm64/x64），Windows 可选 Bash 载荷与宿主 PowerShell 集成 | 本地适配：`engines.dsh` 与 DSH peer 追加 `0.3.0-rc.3`（与上游 PR #1244 一致，未改源码） |
| `dsh-purge-community` | 1.8.13 | Desktop / Web；DSH >=0.2.1-rc.1 <0.4.0-0；Node >=18 | 提示词与规则管理套件：状态自检、提示词与规则分组管理、按 profile 注入与开关、本机备份与回滚，附 redteam / unrestricted 预设与技能 | 官方版本（上游以 GitHub Release tarball 分发，未发布到 npm） |
| `dsh-skydive` | 0.2.0 | Desktop；Node >=22；已验证 DSH 0.3.0-rc.2 | 为 DSH 增加 `cua_flow` 工具与 `cua-flow` 技能：对已授权的单个窗口执行窗口级流式电脑操作，本地解析常用指令，也可让模型逐行输出指令并读回状态提前结束；附可选 macOS 语音面板 | 官方兼容版本 |
| `dsh-windows-mcp` | 0.2.23 | Desktop；Windows；Node >=22 | 通过官方 MCP 客户端桥把 CursorTouch/Windows-MCP 接入 DSH，提供 Windows 桌面自动化：截图、UI 自动化、输入、剪贴板、进程、注册表等 | 升级到兼容版本 |
| `dshmarket` | 1.88.3 | Desktop；清单未声明版本约束 | DSH 内的可视化插件市场：浏览、搜索、一键安装社区插件，支持宿主兼容性提示、分组管理与备份/回滚 | 官方兼容版本（已更新至 1.88.3） |

### Web 端（web profile，9 个）

| 插件 | 版本 | 适用范围 | 功能说明 | 适配/状态 |
| --- | --- | --- | --- | --- |
| `@linxin666/dsh-client-ui-git-graph` | 0.4.14 | Web；dsh >=0.2.1-rc.3 | Web GUI 的 Git 分支选择器与 Git 图：空白会话可选分支，真实宿主端 git 操作与保护 | 升级到最新版 |
| `@linxin666/dsh-client-ui-skin-center` | 0.4.26 | Web；dsh >=0.3.0-rc.1；Node >=24.9 | Web GUI 皮肤中心（唯一皮肤包）：内置皮肤与 `$DSH_HOME/skins` 纯资产目录，页面内实时试用、一键应用原子切换（免刷新） | 升级；替代已退役空壳 `@linxin666/dsh-skins@0.2.9` |
| `@linxin666/dsh-liangshen` | 0.4.26 | Web；dsh >=0.3.0-rc.1 | 梁神（LiangShen）agent preset 及其 composer 开关：激活时声明内置 preset，新会话可直接选用 | 升级 |
| `@linxin666/dsh-pet` | 0.4.26 | Web；dsh >=0.3.0-rc.1 | Web GUI 多宠物陪伴插件：随模型活动反应的悬浮宠物，支持命名、抚摸/喂食互动与亲密度 | 升级 |
| `@linxin666/dsh-session-archive` | 0.4.26 | Web；dsh >=0.3.0-rc.1 | DSH Web 会话归档管理：集中清单、批量归档/恢复、家族级联物理删除，以及可选自动归档/自动清理策略 | 升级 |
| `@liustack/modsearch` | 5.10.17 | Web；Node >=22.13 | 面向编码 Agent 的免费网页搜索：网页搜索、X（Twitter）搜索与页面抓取，供无原生联网的模型使用；免注册免 API key（Firecrawl keyless 每月 1000 免费额度） | 升级；`dist/main.js` 被根 `.gitignore` 忽略但运行时必需，已强制入库 |
| `dsh-better-sidebar` | 0.35.1 | Web；DSH >=0.3.0-rc.1 <0.4.0 | 更好用的侧边栏与底部工作台：开箱即用的开发工作台（资源管理器、编辑器、终端、Git、浏览器等），可在 设置 → Side 卡片 深度自定义并一键回退官方标签 | 升级（原 0.17.1 被 0.3.0-rc.2 拒绝加载） |
| `dsh-routing-suite` | 0.1.2 | Web（并注册 routing-suite agent preset）；Node >=22.19 | 轻量可选的智能路由模式：仅在选用「智能路由」预设时，按会话首条任务判断「先检查再改」或「直接实现」，向 system prompt 追加一段简短工作方式提示 | 本地适配：兼容 0.3 Session 的 `snapshotEvents()` 读取（上游无更新） |
| `dsh-vision-router` | 3.6.2 | Web；DSH >=0.2.1-rc.5 <0.3.1-0；Node >=24.9 | 给纯文本模型加视觉能力：内置免费视觉链路与像素级视觉工具（裁剪、定位、OCR、像素对比等）；默认免费回退会把图片发给远程视觉提供商，除非配置严格本地 | 升级（原 2.0.1 被 0.3.0-rc.2 拒绝加载） |

### 适配说明

- **本地适配（5 个）**
  - `@dmh2002/dsh-connect-qoder@1.27.1`：peer 范围追加 `>=0.3.0-rc.1 <0.4.0-0`；移除已删除的 `@deepseek-ai/dsh-client-ui-settings-plugins` peer 与客户端 inject 边。
  - `@twinsearth/ai-prison-dsh-plugin@2.0.6`：`engines.dsh` 放宽为 `>=0.2.2-0 <0.4.0-0`；`lib/tools.js` 的 `resolveToolCwd` 优先读取 `exec.agent.session`（0.3 Agent 表面），再回退旧 Session store 查找。
  - `dsh-clean-cdisk@1.1.0`：一次性模型复核请求改用 0.3 的 `RequestUserInput` 形状（`{ role, content }`，不带持久化消息的 `id`/`source`），识别 `aborted` 终止原因并保持失败不删除；声明 `engines.dsh: ">=0.3.0-rc.1 <0.4.0-0"`。
  - `dsh-ops@0.5.8`：`engines.dsh` 与 `peerDependencies["@deepseek-ai/dsh"]` 追加 `0.3.0-rc.3`（精确白名单仍拒绝 0.3.0 正式版及以后）；与上游开放 PR #1244 的做法一致，未改 `lib/` 源码。安装时需在插件目录补 `semver@7.8.6`（`link:` 安装不会自动装依赖）。
  - `dsh-routing-suite@0.1.2`：0.3.0-rc.2 的 Session 已移除 `events`，改为兼容读取 `snapshotEvents()`，避免自动路由静默失效。
- **其余 22 个**：官方原样收录 9 个（含 `dsh-purge-community`），升级到兼容或最新版本 13 个；逐项见上表「适配/状态」列。
- **说明**
  - `dsh-clean-cdisk` 为本地插件（原以 `link:` 安装），其余为 npm 发布的插件源码；目录名与包名一致（含 `@scope/` 作用域目录），方便按插件定位。
  - `dsh-purge-community` 上游以 GitHub Release tarball 分发（`dsh.install.preferred: tarball`），npm 上只有占位的 `0.0.0-stage`，因此本仓库以 git 源固定提交提供安装；目录为上游 1.8.13 发行内容，未做改动。
  - Web 端插件仅适用于 `web` profile，不会在 `desktop` profile 中加载；desktop 的 `cordis.patch.yml` 已无相关残留覆盖。
  - `@liustack/modsearch/dist/main.js` 被根 `.gitignore` 的 `dist` 规则忽略，但运行时由 `dsh/index.js` 以 `../dist/main.js` 直接启动，本仓库已强制纳入；克隆后请确认该文件存在。
  - 仓库不含任何 `node_modules`、嵌套 `.git` 或运行期私有文件（如 ai-prison 的 `.install-token`）。