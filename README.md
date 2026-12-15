# dsh-plugins
存放一些我试用过的 DSH 插件，以及对一些插件做的优化

## 已收录插件（2026-12-15，适配 DSH 0.3.0-rc.2）

以下目录为当前 DSH Desktop / Web profile 使用的插件源码（已排除 node_modules、.git 与运行期生成的私有文件），并包含针对 DSH 0.3.0-rc.2 的本地适配。

### 桌面端（desktop profile）

- `@deepseek-ai/dsh-subagent-codex@0.3.0-rc.2`
- `@dmh2002/dsh-connect-qoder@1.27.1` — 本地适配：peer 范围追加 `>=0.3.0-rc.1 <0.4.0-0`；移除已删除的 `@deepseek-ai/dsh-client-ui-settings-plugins` peer 与客户端 inject 边。
- `@michengai/dsh-archive-manager@1.8.3`
- `@twinsearth/ai-prison-dsh-plugin@2.0.6` — 按上游 v2.0.7（提交 `41d13ec9`）回移：`engines.dsh` 放宽为 `>=0.2.2-0 <0.4.0-0`；`lib/tools.js` 的 `resolveToolCwd` 优先读取 `exec.agent.session`（0.3 Agent 表面），再回退旧 Session store 查找。
- `dsh-channel-wechat-ilink@0.1.42`
- `dsh-clean-cdisk@1.1.0` — 本地插件；`lib/reviewer.js` 一次性模型复核请求改用 0.3 的 `RequestUserInput` 形状（`{ role, content }`，不带持久化消息的 `id`/`source`），识别 `aborted` 终止原因并保持失败不删除；`package.json` 声明 `engines.dsh: ">=0.3.0-rc.1 <0.4.0-0"`。
- `dsh-connect-trae@4.19.21`
- `dsh-connect-workbuddy@5.40.0`
- `dsh-free-search@1.2.2`
- `dsh-mobile-plugin@0.5.191`
- `dsh-ops@0.5.8`
- `dsh-windows-mcp@0.2.23`
- `dshmarket@1.88.2`

### Web profile

- `@linxin666/dsh-client-ui-git-graph@0.4.14`
- `@linxin666/dsh-client-ui-skin-center@0.4.26`
- `@linxin666/dsh-liangshen@0.4.26`
- `@linxin666/dsh-pet@0.4.26`
- `@linxin666/dsh-session-archive@0.4.26`
- `@liustack/modsearch@5.10.17` — 注意：其 `dist/` 被根 `.gitignore` 的 `dist` 规则忽略，但运行时由 `dsh/index.js` 以 `../dist/main.js` 直接启动；本仓库已强制纳入 `@liustack/modsearch/dist/main.js`，克隆后请确认该文件存在。
- `dsh-better-sidebar@0.35.1`
- `dsh-routing-suite@0.1.2` — 本地适配：0.3.0-rc.2 的 Session 已移除 `events`，改为兼容读取 `snapshotEvents()`，避免自动路由静默失效。
- `dsh-vision-router@3.6.2`

> 说明：`dsh-connect-qoder`、`ai-prison-dsh-plugin`、`dsh-clean-cdisk`、`dsh-routing-suite` 的改动为本地兼容适配；其余插件为官方发布的兼容 0.3.0-rc.2 的版本。
