/**
 * dsh-clean-cdisk — 宿主半。
 *
 * 挂三条 HTTP 路由，全部挂在 webServer 上，客户端半用 fetch 调：
 *   GET  /clean-cdisk/state     —— 读上次扫描结果 + 磁盘容量 + 最近日志
 *   POST /clean-cdisk/scan      —— 手动触发一次全量扫描（唯一的扫描入口，没有定时器）
 *   POST /clean-cdisk/delete    —— 提交勾选的条目：先模型复核，再删，再写日志
 *
 * 没有任何定时器、没有开机自启、没有后台循环。用户不点，这里什么都不做。
 */
import { scanAll, readDisk } from './scanner.js'
import { reviewWithModel } from './reviewer.js'
import { deleteItems } from './cleaner.js'
import { appendDeletionLog, readRecentLogs, readFullLog } from './logger.js'

export const name = 'dsh-clean-cdisk'
export const inject = ['webServer']

const STATE_PATH = '/clean-cdisk/state'
const SCAN_PATH = '/clean-cdisk/scan'
const DELETE_PATH = '/clean-cdisk/delete'

/** 进程内缓存：上一次扫描结果。重启即丢，符合「手动触发」的语义。 */
let lastScan = null
/** 同时只允许一次扫描/删除，避免用户连点。 */
let busy = null

function sendJson(res, statusCode, value) {
  const body = JSON.stringify(value)
  res.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(body)
}

function readJsonBody(req, limitBytes = 2 * 1024 * 1024) {
  return new Promise((resolve) => {
    const chunks = []
    let bytes = 0
    req.on('data', (chunk) => {
      bytes += chunk.length
      if (bytes > limitBytes) {
        req.destroy()
        resolve(null)
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        resolve(parsed && typeof parsed === 'object' ? parsed : null)
      } catch {
        resolve(null)
      }
    })
    req.on('error', () => resolve(null))
  })
}

/** 从宿主服务里取模型：llm + 当前默认模型选择。 */
function modelAccessOf(ctx) {
  const get = (key) => (typeof ctx.get === 'function' ? ctx.get(key) : undefined)
  const llm = get('llm')
  const agentDefaultModel = get('agentDefaultModel')
  let selection
  try {
    selection = agentDefaultModel?.currentSelection?.()
  } catch {
    selection = undefined
  }
  return { llm, selection }
}

export function apply(ctx) {
  ctx.effect(() => {
    const disposeState = ctx.webServer.register({
      kind: 'exact',
      path: STATE_PATH,
      handler: async (req, res) => {
        const disk = await readDisk()
        sendJson(res, 200, {
          ok: true,
          scan: lastScan,
          disk,
          busy: busy !== null,
          recent: await readRecentLogs(),
        })
      },
    })

    const disposeScan = ctx.webServer.register({
      kind: 'exact',
      path: SCAN_PATH,
      handler: async (req, res) => {
        if (req.method !== 'POST') {
          sendJson(res, 405, { ok: false, error: 'method not allowed' })
          return
        }
        if (busy !== null) {
          sendJson(res, 409, { ok: false, error: '上一次操作还没结束' })
          return
        }
        busy = 'scan'
        try {
          lastScan = await scanAll()
          sendJson(res, 200, { ok: true, scan: lastScan })
        } catch (error) {
          sendJson(res, 500, {
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        } finally {
          busy = null
        }
      },
    })

    const disposeDelete = ctx.webServer.register({
      kind: 'exact',
      path: DELETE_PATH,
      handler: async (req, res) => {
        if (req.method !== 'POST') {
          sendJson(res, 405, { ok: false, error: 'method not allowed' })
          return
        }
        if (busy !== null) {
          sendJson(res, 409, { ok: false, error: '上一次操作还没结束' })
          return
        }
        const body = await readJsonBody(req)
        const requested = Array.isArray(body?.items) ? body.items : []
        if (requested.length === 0) {
          sendJson(res, 400, { ok: false, error: '没有勾选任何条目' })
          return
        }

        busy = 'delete'
        const startedAt = new Date().toISOString()
        try {
          // 只接受扫描结果里真实存在、且规则允许删除的条目
          const allowed = new Map()
          if (lastScan) {
            for (const category of lastScan.categories) {
              if (category.risk === 'locked') continue
              for (const entry of category.entries) {
                allowed.set(entry.path, {
                  id: entry.path,
                  path: entry.path,
                  bytes: entry.bytes,
                  risk: category.risk,
                  category: category.title,
                })
              }
            }
          }
          const candidates = requested
            .map((raw) => allowed.get(String(raw?.path ?? '')))
            .filter(Boolean)

          if (candidates.length === 0) {
            sendJson(res, 400, {
              ok: false,
              error: '勾选的条目不在最近一次扫描结果里，请重新扫描后再删',
            })
            return
          }

          // ── 闸门 2：模型复核 ──────────────────────────────────────────
          const access = modelAccessOf(ctx)
          const review = await reviewWithModel(access, candidates)
          if (!review.ok) {
            const record = {
              startedAt,
              finishedAt: new Date().toISOString(),
              trigger: 'manual',
              deleted: [],
              skipped: candidates,
              failed: [],
              freed: 0,
              model: null,
              reviewNote: review.error ?? '模型复核未通过，本次未删除',
            }
            await appendDeletionLog(record)
            sendJson(res, 200, {
              ok: false,
              error: review.error,
              deleted: [],
              skipped: candidates.map((c) => ({ ...c, reason: '未通过模型复核' })),
              failed: [],
              freed: 0,
              log: record,
            })
            return
          }

          const approved = []
          const rejected = []
          for (const candidate of candidates) {
            const verdict = review.verdicts.get(candidate.id)
            if (verdict?.allow === true) approved.push(candidate)
            else {
              rejected.push({
                ...candidate,
                reason: verdict?.reason || '模型未放行（漏判按不放行处理）',
              })
            }
          }

          // ── 闸门 1 + 3：规则闸门与路径闸门在 deleteItems 里 ────────────
          const result = await deleteItems(approved)
          const finishedAt = new Date().toISOString()

          // 把已删条目从内存里的扫描结果中剔除，并刷新容量，
          // 这样前端 load() 拉到的就是删除后的状态，而不是把删掉的文件又画回来。
          if (lastScan && result.deleted.length > 0) {
            const removedPaths = new Set(result.deleted.map((item) => item.path))
            const categories = lastScan.categories.map((category) => {
              const entries = category.entries.filter((entry) => !removedPaths.has(entry.path))
              if (entries.length === category.entries.length) return category
              const bytes = entries.reduce((sum, entry) => sum + entry.bytes, 0)
              return {
                ...category,
                entries,
                bytes,
                count: entries.length,
                truncated: false,
              }
            })
            const sumOf = (risk) =>
              categories.filter((c) => c.risk === risk).reduce((sum, c) => sum + c.bytes, 0)
            const safe = sumOf('safe')
            const caution = sumOf('caution')
            lastScan = {
              ...lastScan,
              disk: (await readDisk()) ?? lastScan.disk,
              categories,
              totals: { safe, caution, locked: sumOf('locked'), reclaimable: safe + caution },
            }
          }

          const record = {
            startedAt,
            finishedAt,
            trigger: 'manual',
            deleted: result.deleted,
            skipped: [...rejected, ...result.skipped],
            failed: result.failed,
            freed: result.freed,
            model: access.selection ? access.selection.provider + '/' + access.selection.model : null,
            reviewNote: '模型复核通过 ' + approved.length + ' 项',
          }
          await appendDeletionLog(record)

          sendJson(res, 200, {
            ok: true,
            deleted: result.deleted,
            skipped: record.skipped,
            failed: result.failed,
            freed: result.freed,
            model: record.model,
            log: record,
            recent: await readRecentLogs(),
            scan: lastScan,
          })
        } catch (error) {
          sendJson(res, 500, {
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          })
        } finally {
          busy = null
        }
      },
    })

    return () => {
      disposeState?.()
      disposeScan?.()
      disposeDelete?.()
    }
  }, 'dsh-clean-cdisk: http routes')
}

export { STATE_PATH, SCAN_PATH, DELETE_PATH, readFullLog }
