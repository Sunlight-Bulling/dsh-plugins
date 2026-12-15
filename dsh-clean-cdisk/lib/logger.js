/**
 * dsh-clean-cdisk — 删除日志。
 *
 * 每次删除追加一行 JSON 到 ~/.dsh/clean-cdisk/deletions.jsonl，
 * 同时维护一个最近 N 条的索引方便 UI 直接读。
 * 只写日志，从不删日志。
 */
import { mkdir, appendFile, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { homedir } from 'node:os'

const ROOT = join(process.env.DSH_HOME ?? join(homedir(), '.dsh'), 'clean-cdisk')
const LOG_FILE = join(ROOT, 'deletions.jsonl')
const INDEX_FILE = join(ROOT, 'recent.json')
const MAX_INDEX = 50

async function ensureRoot() {
  await mkdir(ROOT, { recursive: true })
}

/**
 * 记录一次删除。
 * @param {{ startedAt:string, finishedAt:string, trigger:string,
 *           deleted:Array, skipped:Array, failed:Array,
 *           freed:number, model:string|null, reviewNote:string|null }} record
 */
export async function appendDeletionLog(record) {
  await ensureRoot()
  await appendFile(LOG_FILE, JSON.stringify(record) + '\n', 'utf8')

  let index = []
  try {
    index = JSON.parse(await readFile(INDEX_FILE, 'utf8'))
    if (!Array.isArray(index)) index = []
  } catch {
    index = []
  }
  index.unshift({
    at: record.finishedAt,
    freed: record.freed,
    deletedCount: record.deleted.length,
    failedCount: record.failed.length,
    skippedCount: record.skipped.length,
    model: record.model,
  })
  await writeFile(INDEX_FILE, JSON.stringify(index.slice(0, MAX_INDEX), null, 2), 'utf8')
}

/** 读最近 N 条删除摘要。 */
export async function readRecentLogs(limit = MAX_INDEX) {
  try {
    const index = JSON.parse(await readFile(INDEX_FILE, 'utf8'))
    return Array.isArray(index) ? index.slice(0, limit) : []
  } catch {
    return []
  }
}

/** 读完整日志（最新的在前）。 */
export async function readFullLog(limit = 20) {
  try {
    const text = await readFile(LOG_FILE, 'utf8')
    return text
      .split('\n')
      .filter(Boolean)
      .slice(-limit)
      .reverse()
  } catch {
    return []
  }
}

export { LOG_FILE, ROOT }
