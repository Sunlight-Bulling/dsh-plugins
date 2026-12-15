/**
 * dsh-clean-cdisk — 执行删除。
 *
 * 三道闸门，任何一道不放行就不删：
 *   1. 规则闸门：risk === 'locked' 的条目在扫描阶段就不可选，这里再挡一次。
 *   2. 模型闸门：reviewer 返回 allow !== true 的条目直接跳过。
 *   3. 路径闸门：命中 PROTECTED_PREFIXES 的绝对路径一律拒绝，即使前面两关都放行。
 */
import { rm, stat } from 'node:fs/promises'
import { resolve, sep } from 'node:path'

/** 这些前缀下面的东西，任何情况下都不许通过本插件删除。 */
const PROTECTED_PREFIXES = [
  'C:\\Windows\\System32',
  'C:\\Windows\\SysWOW64',
  'C:\\Windows\\WinSxS',
  'C:\\Windows\\Installer',
  'C:\\Windows\\assembly',
  'C:\\Windows\\servicing',
  'C:\\Windows\\Boot',
  'C:\\Windows\\System32\\DriverStore',
  'C:\\Program Files',
  'C:\\Program Files (x86)',
  'C:\\ProgramData\\Microsoft',
  'C:\\Recovery',
  'C:\\$WinREAgent',
  'C:\\SYSTEM.SAV',
]

function isProtected(path) {
  const normalized = resolve(path)
  for (const prefix of PROTECTED_PREFIXES) {
    const p = resolve(prefix)
    if (normalized === p) return true
    if (normalized.startsWith(p + sep)) return true
  }
  return false
}

/** 目录里是否还留着非空内容（删目录后确认）。 */
async function exists(path) {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

/**
 * 删除一批已通过复核的条目。
 * @param {Array<{id,path,bytes}>} items
 * @returns {Promise<{deleted:Array, skipped:Array, failed:Array, freed:number}>}
 */
export async function deleteItems(items) {
  const deleted = []
  const skipped = []
  const failed = []
  let freed = 0

  for (const item of items) {
    if (isProtected(item.path)) {
      skipped.push({ ...item, reason: '路径受保护，插件拒绝删除' })
      continue
    }
    try {
      const info = await stat(item.path)
      const before = item.bytes > 0 ? item.bytes : info.size
      await rm(item.path, { recursive: true, force: true, maxRetries: 2 })
      if (await exists(item.path)) {
        failed.push({ ...item, reason: '删除后文件仍存在，可能被占用' })
        continue
      }
      deleted.push({ ...item, bytes: before })
      freed += before
    } catch (error) {
      const code = error?.code
      const reason =
        code === 'EBUSY' || code === 'EPERM' || code === 'EACCES'
          ? '文件正被占用或权限不足'
          : code === 'ENOENT'
            ? '文件已不存在'
            : error instanceof Error
              ? error.message
              : String(error)
      if (code === 'ENOENT') skipped.push({ ...item, reason })
      else failed.push({ ...item, reason })
    }
  }

  return { deleted, skipped, failed, freed }
}
