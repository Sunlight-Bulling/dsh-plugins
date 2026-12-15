/**
 * dsh-clean-cdisk — 扫描器。
 *
 * 只做两件事：把规则展开成真实路径，统计每个条目的大小并保留可下钻的文件清单。
 * 不做删除，不调用模型。删除在 cleaner.js，模型复核在 reviewer.js。
 *
 * 并发模型：信号量只包住「一次 fs 调用」，绝不包住「等待子目录递归」，
 * 否则父子任务互相占坑会死锁。
 */
import { readdir, stat, lstat } from 'node:fs/promises'
import { join, extname, basename } from 'node:path'
import { homedir } from 'node:os'
import { RULES, RISK_META, GROUP_TITLES } from './rules.js'

const MAX_ENTRIES_PER_CATEGORY = 300
const MAX_DEPTH = 5
const CONCURRENCY = 16
const MAX_CHILDREN_SCANNED = 60000

/** 计数信号量。 */
function createSemaphore(max) {
  let active = 0
  const waiting = []
  const release = () => {
    active -= 1
    const next = waiting.shift()
    if (next) next()
  }
  return async (run) => {
    if (active >= max) {
      await new Promise((resolve) => waiting.push(resolve))
    }
    active += 1
    try {
      return await run()
    } finally {
      release()
    }
  }
}

const slot = createSemaphore(CONCURRENCY)

/** 把 %VAR% 形式的占位符换成真实路径。 */
function expand(p) {
  return p
    .replace(/%LOCALAPPDATA%/gi, process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'))
    .replace(/%APPDATA%/gi, process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'))
    .replace(/%USERPROFILE%/gi, homedir())
}

async function readDirSafe(dir) {
  return slot(async () => {
    try {
      return await readdir(dir, { withFileTypes: true })
    } catch {
      return null
    }
  })
}

async function statSafe(path) {
  return slot(async () => {
    try {
      return await stat(path)
    } catch {
      return null
    }
  })
}

/** 目录里所有文件的累计大小与数量。失败即视为 0，不抛。 */
async function measureDir(dir, depth = 0) {
  if (depth > MAX_DEPTH) return { bytes: 0, files: 0 }
  const entries = await readDirSafe(dir)
  if (!entries) return { bytes: 0, files: 0 }

  const results = await Promise.all(
    entries.slice(0, MAX_CHILDREN_SCANNED).map(async (entry) => {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) return measureDir(full, depth + 1)
      if (!entry.isFile()) return { bytes: 0, files: 0 }
      const info = await statSafe(full)
      return info ? { bytes: info.size, files: 1 } : { bytes: 0, files: 0 }
    }),
  )

  let bytes = 0
  let files = 0
  for (const r of results) {
    bytes += r.bytes
    files += r.files
  }
  return { bytes, files }
}

/**
 * 列出一个目录的直接子项。
 * totalBytes/totalCount 是全量真实值；entries 只保留最大的若干条给 UI 下钻。
 */
async function listChildren(displayLimit, dir) {
  const entries = await readDirSafe(dir)
  if (!entries) return { totalBytes: 0, totalCount: 0, entries: [] }

  // 子项过多时只量前 N 个，并把结果标成估算值，绝不把不完整的数当成真实总量
  const capped = entries.length > MAX_CHILDREN_SCANNED
  const measured = await Promise.all(
    entries.slice(0, MAX_CHILDREN_SCANNED).map(async (entry) => {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        const r = await measureDir(full)
        if (r.bytes <= 0) return null
        return { path: full, name: entry.name, bytes: r.bytes, isDir: true, files: r.files }
      }
      if (!entry.isFile()) return null
      const info = await statSafe(full)
      if (!info || info.size <= 0) return null
      return { path: full, name: entry.name, bytes: info.size, isDir: false }
    }),
  )

  const items = measured.filter(Boolean)
  let totalBytes = 0
  for (const item of items) totalBytes += item.bytes
  items.sort((a, b) => b.bytes - a.bytes)
  return {
    totalBytes,
    totalCount: capped ? entries.length : items.length,
    estimated: capped,
    entries: items.slice(0, displayLimit),
  }
}

/** 只挑指定后缀的文件，按体积降序。 */
async function listFilesByGlob(displayLimit, dir, pattern) {
  const entries = await readDirSafe(dir)
  if (!entries) return { totalBytes: 0, totalCount: 0, entries: [] }
  const suffix = pattern.replace(/^\*/, '').toLowerCase()
  const items = []
  for (const entry of entries) {
    if (!entry.isFile()) continue
    if (!entry.name.toLowerCase().endsWith(suffix)) continue
    const full = join(dir, entry.name)
    const info = await statSafe(full)
    if (!info || info.size <= 0) continue
    items.push({ path: full, name: entry.name, bytes: info.size, isDir: false })
  }
  items.sort((a, b) => b.bytes - a.bytes)
  return {
    totalBytes: items.reduce((s, i) => s + i.bytes, 0),
    totalCount: items.length,
    entries: items.slice(0, displayLimit),
  }
}

/** 各类 *-updater 目录里遗留的大安装包。 */
async function listUpdaterLeftovers(displayLimit, root, minBytes) {
  const dirs = await readDirSafe(root)
  if (!dirs) return { totalBytes: 0, totalCount: 0, entries: [] }
  const items = []
  for (const d of dirs) {
    if (!d.isDirectory() || !d.name.endsWith('-updater')) continue
    const files = await readDirSafe(join(root, d.name))
    if (!files) continue
    for (const f of files) {
      if (!f.isFile() || extname(f.name).toLowerCase() !== '.exe') continue
      const full = join(root, d.name, f.name)
      const info = await statSafe(full)
      if (!info || info.size < minBytes) continue
      items.push({ path: full, name: d.name + '/' + f.name, bytes: info.size, isDir: false })
    }
  }
  items.sort((a, b) => b.bytes - a.bytes)
  return {
    totalBytes: items.reduce((s, i) => s + i.bytes, 0),
    totalCount: items.length,
    entries: items.slice(0, displayLimit),
  }
}

/** JetBrains：每个 IDE 版本下只取 caches/index/log/tmp/compile-server。 */
async function listJetbrains(displayLimit, root) {
  const ides = await readDirSafe(root)
  if (!ides) return { totalBytes: 0, totalCount: 0, entries: [] }
  const wanted = ['caches', 'index', 'log', 'tmp', 'compile-server']
  const items = []
  for (const ide of ides) {
    if (!ide.isDirectory()) continue
    for (const sub of wanted) {
      const full = join(root, ide.name, sub)
      const info = await statSafe(full)
      if (!info || !info.isDirectory()) continue
      const r = await measureDir(full)
      if (r.bytes <= 0) continue
      items.push({ path: full, name: ide.name + '/' + sub, bytes: r.bytes, isDir: true, files: r.files })
    }
  }
  items.sort((a, b) => b.bytes - a.bytes)
  return {
    totalBytes: items.reduce((s, i) => s + i.bytes, 0),
    totalCount: items.length,
    entries: items.slice(0, displayLimit),
  }
}

/** 展开一条规则，返回该分类的结果。 */
async function runRule(rule) {
  const displayLimit = MAX_ENTRIES_PER_CATEGORY
  let totalBytes = 0
  let totalCount = 0
  let estimated = false
  const entries = []

  for (const rawPath of rule.paths) {
    const root = expand(rawPath)
    let bucket

    if (rule.match === 'updater-exe') {
      bucket = await listUpdaterLeftovers(displayLimit, root, rule.minBytes ?? 0)
    } else if (rule.match === 'jetbrains') {
      bucket = await listJetbrains(displayLimit, root)
    } else if (rule.match === 'file') {
      bucket = await listFilesByGlob(displayLimit, root, rule.glob ?? '*')
    } else {
      const info = await slot(async () => {
        try {
          return await lstat(root)
        } catch {
          return null
        }
      })
      if (!info) continue // 这个位置在这台机器上不存在，正常跳过
      if (!info.isDirectory()) {
        bucket =
          info.size > 0
            ? {
                totalBytes: info.size,
                totalCount: 1,
                entries: [{ path: root, name: basename(root), bytes: info.size, isDir: false }],
              }
            : { totalBytes: 0, totalCount: 0, entries: [] }
      } else {
        bucket = await listChildren(displayLimit, root)
      }
    }

    totalBytes += bucket.totalBytes
    totalCount += bucket.totalCount
    if (bucket.estimated) estimated = true
    entries.push(...bucket.entries)
  }

  const seen = new Set()
  const unique = entries.filter((e) => {
    if (seen.has(e.path)) return false
    seen.add(e.path)
    return true
  })
  unique.sort((a, b) => b.bytes - a.bytes)

  return {
    id: rule.id,
    group: rule.group,
    groupTitle: GROUP_TITLES[rule.group] ?? rule.group,
    title: rule.title,
    risk: rule.risk,
    riskLabel: RISK_META[rule.risk]?.label ?? rule.risk,
    note: rule.note,
    preferCommand: rule.preferCommand ?? null,
    deletable: rule.risk !== 'locked',
    bytes: totalBytes,
    count: totalCount,
    estimated,
    shown: unique.length,
    truncated: totalCount > unique.length,
    entries: unique.slice(0, displayLimit),
  }
}

/** 全量扫描。 */
export async function scanAll(onProgress) {
  const startedAt = Date.now()
  const categories = []
  let index = 0
  for (const rule of RULES) {
    index += 1
    try {
      onProgress?.(index, RULES.length, rule.title)
    } catch {
      /* 进度回调失败不影响扫描 */
    }
    const result = await runRule(rule)
    if (result.bytes > 0 || result.risk === 'locked') categories.push(result)
  }

  categories.sort((a, b) => {
    const rank = { safe: 0, caution: 1, locked: 2 }
    const d = (rank[a.risk] ?? 9) - (rank[b.risk] ?? 9)
    return d !== 0 ? d : b.bytes - a.bytes
  })

  const sumOf = (risk) => categories.filter((c) => c.risk === risk).reduce((s, c) => s + c.bytes, 0)

  return {
    scannedAt: new Date().toISOString(),
    elapsedMs: Date.now() - startedAt,
    disk: await readDisk(),
    totals: {
      safe: sumOf('safe'),
      caution: sumOf('caution'),
      locked: sumOf('locked'),
      reclaimable: sumOf('safe') + sumOf('caution'),
    },
    categories,
  }
}

/** C 盘容量。 */
export async function readDisk() {
  try {
    const { execFile } = await import('node:child_process')
    const { promisify } = await import('node:util')
    const run = promisify(execFile)
    const { stdout } = await run(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        "Get-CimInstance Win32_LogicalDisk -Filter \"DeviceID='C:'\" | ForEach-Object { \"$($_.FreeSpace)|$($_.Size)\" }",
      ],
      { windowsHide: true, timeout: 15000 },
    )
    const [free, size] = String(stdout).trim().split('|').map(Number)
    if (Number.isFinite(free) && Number.isFinite(size) && size > 0) {
      return { drive: 'C:', free, size, used: size - free, percent: (free / size) * 100 }
    }
  } catch {
    /* 落到下面的兜底 */
  }
  return null
}
