/**
 * dsh-clean-cdisk — 删除前复核。
 *
 * 用户明确要求：「模型删除时也要对删除内容进行判别，防止识别错导致误删」。
 * 所以删除链路是：勾选 → 送模型复核 → 只删模型放行的 → 写日志。
 *
 * 模型不可用（没配置 provider/model、网络失败、超时）时：
 *   - 一律不放行。宁可这次不删，也不能猜。
 *   - 结果里明确写清楚为什么没删，UI 原样显示。
 */
const SYSTEM_PROMPT = [
  '你是磁盘清理的复核员。用户要删除一些文件/目录，你的唯一任务是判断「删了会不会出事」。',
  '只输出一个 JSON 对象，不要散文、不要 markdown、不要反问。',
  '格式：{"verdicts":[{"id":"<原样返回>","allow":true|false,"reason":"<20字以内中文理由>"}]}',
  '判定标准：',
  '- allow=true：临时文件、崩溃转储、可重建缓存、更新器残留安装包、回收站内容、旧补丁包。',
  '- allow=false：系统组件、驱动、程序安装目录、用户文档/照片/代码仓库、配置文件、数据库、',
  '  任何看起来是「用户自己产生的内容」而不是「程序自己产生的垃圾」的路径。',
  '- 拿不准就 allow=false。',
].join('\n')

/** 把待删清单压成模型能读的紧凑文本。 */
function buildUserMessage(candidates) {
  const lines = ['待复核清单（每行：id | 大小 | 风险标注 | 路径）：']
  for (const item of candidates) {
    const mb = (item.bytes / 1048576).toFixed(1)
    lines.push(item.id + ' | ' + mb + 'MB | ' + item.risk + ' | ' + item.path)
  }
  lines.push('')
  lines.push('逐条判定，按格式返回 JSON。')
  return lines.join('\n')
}

/** 从模型回复里抠出 JSON（可能被三反引号代码块包裹）。 */
function extractJson(text) {
  const fenced = /\u0060{3}(?:json)?\s*([\s\S]*?)\u0060{3}/i.exec(text)
  const body = fenced ? fenced[1] : text
  const start = body.indexOf('{')
  const end = body.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    return JSON.parse(body.slice(start, end + 1))
  } catch {
    return null
  }
}

/**
 * 请模型复核。
 * @param {object} deps { llm, selection }
 * @param {Array<{id,path,bytes,risk}>} candidates
 * @param {AbortSignal} [signal]
 */
export async function reviewWithModel(deps, candidates, signal) {
  const { llm, selection } = deps ?? {}
  if (!llm || typeof llm.stream !== 'function') {
    return { ok: false, verdicts: new Map(), error: '这台机器上没有可用的模型服务（llm 服务缺失）' }
  }
  if (!selection || !selection.provider || !selection.model) {
    return { ok: false, verdicts: new Map(), error: '还没有配置模型，请先在「设置 → 模型」里选一个' }
  }
  if (candidates.length === 0) {
    return { ok: true, verdicts: new Map() }
  }

  let text = ''
  let failure = null
  try {
    const stream = llm.stream({
      provider: selection.provider,
      model: selection.model,
      system: SYSTEM_PROMPT,
      // DSH 0.3.0-rc.2: one-shot input is RequestUserInput ({ role, content } only).
      // Message id/source belong to durable Session messages and are rejected on
      // hand-built requests, so this call passes plain user input.
      messages: [
        Object.freeze({
          role: 'user',
          content: [{ type: 'text', text: buildUserMessage(candidates) }],
        }),
      ],
      maxTokens: 2000,
      ...(signal === undefined ? {} : { signal }),
    })

    for await (const chunk of stream) {
      if (chunk?.type === 'text-delta' && typeof chunk.text === 'string') text += chunk.text
      else if (chunk?.type === 'finish') {
        const reason = chunk.reason
        // 0.3.0-rc.2 reports both provider errors and aborts as finish chunks
        // carrying a failure; either way the review must fail closed.
        if (reason?.kind === 'error' || reason?.kind === 'aborted') {
          failure = reason.failure?.message ?? (reason.kind === 'aborted' ? '模型调用已中止' : '模型调用失败')
        }
      }
    }
  } catch (error) {
    failure = error instanceof Error ? error.message : String(error)
  }

  if (failure) {
    return { ok: false, verdicts: new Map(), error: '模型复核失败：' + failure }
  }

  const parsed = extractJson(text)
  if (!parsed || !Array.isArray(parsed.verdicts)) {
    return { ok: false, verdicts: new Map(), error: '模型没有按格式返回判定结果，本次不删除任何文件' }
  }

  const known = new Set(candidates.map((c) => c.id))
  const verdicts = new Map()
  for (const v of parsed.verdicts) {
    if (!v || typeof v.id !== 'string') continue
    if (!known.has(v.id)) continue // 模型编出来的 id 一律忽略
    verdicts.set(v.id, {
      allow: v.allow === true,
      reason: typeof v.reason === 'string' ? v.reason.slice(0, 120) : '',
    })
  }

  // 模型漏判的条目按「不许删」处理——漏判不等于同意
  return { ok: true, verdicts }
}
