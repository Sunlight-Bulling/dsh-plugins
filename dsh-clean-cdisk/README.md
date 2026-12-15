# dsh-clean-cdisk

C 盘容量与垃圾文件监控插件（DSH / DeepSeek Harness）。

## 它做什么

- **侧栏一行「C 盘清理」**，点开后是完整面板。
- **只有「刷新扫描」按钮会触发扫描**，没有任何定时器、没有开机自启、没有后台轮询。
- 扫描结果**按删除安全度分三档**，分类**默认展开**，直接列出该档下**所有被标记的文件**；
  点击分类标题可折叠/展开。每一类右侧有 **「清理此类」** 按钮，每一行有 **「删除」** 按钮，
  底部常驻操作栏提供 **「全选可清理项」/「清空选择」/「清理选中」**。

  | 档位 | 含义 | 能否删 |
  | --- | --- | --- |
  | 可直接删除 | 纯垃圾，删了没有副作用 | 可勾选 |
  | 可删但会重建 | 缓存类，下次使用重新生成 | 可勾选 |
  | 禁止删除 | 系统/数据目录，只读展示 | 灰掉 |

- **删除前先让模型复核**：勾选 → 送当前 DSH 模型逐条判定 → 只删模型放行的。
  模型不可用、超时、或没按格式回答，一律**不删**。
- 删完给出**删除总结**（释放多少、删了几项、被拦几项、失败几项），并写入**删除日志**
  （`~/.dsh/clean-cdisk/deletions.jsonl`）。

## 三道删除闸门

1. **规则闸门** —— `risk: locked` 的分类在 UI 里不可勾选，后端也会再挡一次。
2. **模型闸门** —— 模型没放行的条目直接跳过；模型漏判按「不放行」处理。
3. **路径闸门** —— 命中受保护前缀（`C:\Windows\System32`、`C:\Program Files`、
   `C:\Windows\WinSxS` 等）的绝对路径一律拒绝，即使前两关都放行。

## 安装

```powershell
cd "C:\Users\<你>\.dsh\profiles\desktop"
pnpm add link:D:/path/to/clean-cdisk
```

然后在 `cordis.patch.yml` 的 bundle 列表里加入 `dsh-clean-cdisk`，重启 DSH。

## 文件结构

```
clean-cdisk/
├── package.json          # dsh.bundle.patch + dsh.client.platform
├── cordis.patch.yml      # 一条 loader row
└── lib/
    ├── index.js          # 宿主半：三条 HTTP 路由
    ├── rules.js          # 扫描规则表（分类 + risk 等级）
    ├── scanner.js        # 扫描器（并发池 + 并发安全的大小统计）
    ├── reviewer.js       # 模型复核（llm.stream 一次性调用）
    ├── cleaner.js        # 删除 + 路径保护
    ├── logger.js         # 删除日志
    └── client.js         # 浏览器半：侧栏行 + 主面板
```

## HTTP 路由

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| GET | `/clean-cdisk/state` | 读上次扫描结果 + 容量 + 最近日志（不触发扫描） |
| POST | `/clean-cdisk/scan` | 手动触发一次全量扫描 |
| POST | `/clean-cdisk/delete` | 提交勾选项 → 模型复核 → 删除 → 写日志 |

## 设计取舍

- **不调用模型做分类**：分类完全由 `rules.js` 的静态规则决定，可预测、可审计、不烧 token。
  模型只在「这一步到底能不能删」上做最后一道复核。
- **不做全盘遍历**：只扫已知语义的位置，8~25 秒完成，不会把 C 盘每个角落翻一遍。
- **条目上限**：每个分类最多展示 300 条明细，但**总量数字始终是全量真实值**；
  若某个目录子项过多导致无法精确统计，会标 `estimated: true` 而不是给出假数字。
## 兼容性

- 适配 DSH 0.3.0-rc.2：一次性模型复核请求改用 `RequestUserInput` 形状（`{ role, content }`，不带持久化消息的 `id`/`source`），并识别 `error`/`aborted` 终止原因，失败时保持“不删除”。
- `package.json` 声明 `engines.dsh: ">=0.3.0-rc.1 <0.4.0-0"`。
