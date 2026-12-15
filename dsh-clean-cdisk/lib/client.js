/**
 * dsh-clean-cdisk — 浏览器半。
 *
 * 挂在 sidebar.panellist + main 两个 slot 上：
 *   - sidebar.panellist：侧栏里一行入口「C 盘清理」
 *   - main：点开后占据主区域的完整面板
 *
 * 交互契约（严格按用户要求）：
 *   - 只有「刷新扫描」按钮会触发扫描，没有任何定时器。
 *   - 按 risk 分成三档显示；分类默认展开，点击标题可折叠/展开，
 *     展开后列出该分类下所有被标记的文件。
 *   - 只有 safe / caution 可勾选、可删除，locked 是灰的只读行。
 *   - 每一类有「清理此类」按钮，每一行有「删除」按钮，底部常驻操作栏
 *     —— 点击后调用模型复核 → 只删放行的 → 返回删除总结并写日志。
 */
window.__ModuleLoader__.load({
  id: 'dsh-clean-cdisk',
  factory: function (require) {
    var module = { exports: {} }
    var exports = module.exports
    var React = require('react')

    var PACKAGE_ID = 'dsh-clean-cdisk'
    var PANEL_ID = 'clean-cdisk'
    var STATE_PATH = '/clean-cdisk/state'
    var SCAN_PATH = '/clean-cdisk/scan'
    var DELETE_PATH = '/clean-cdisk/delete'

    var RISK_ORDER = ['safe', 'caution', 'locked']
    var RISK_LABEL = {
      safe: '可直接删除',
      caution: '可删但会重建',
      locked: '禁止删除',
    }
    var RISK_HINT = {
      safe: '纯垃圾，删除没有任何副作用',
      caution: '缓存类，删除后下次使用会重新生成',
      locked: '系统或数据目录，只读展示',
    }

    /* ── 小工具 ────────────────────────────────────────────────────────── */

    function fmtBytes(n) {
      if (!n || n <= 0) return '0 B'
      if (n >= 1099511627776) return (n / 1099511627776).toFixed(2) + ' TB'
      if (n >= 1073741824) return (n / 1073741824).toFixed(2) + ' GB'
      if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB'
      if (n >= 1024) return (n / 1024).toFixed(0) + ' KB'
      return n + ' B'
    }

    function apiUrl(path) {
      var relative = String(path).replace(/^\/+/, '')
      try {
        if (typeof document === 'undefined') return '/' + relative
        return new URL(relative, document.baseURI).pathname
      } catch (e) {
        return '/' + relative
      }
    }

    function postJson(path, payload) {
      return fetch(apiUrl(path), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload || {}),
      }).then(function (response) {
        return response.json().then(function (body) {
          if (!response.ok || (body && body.ok === false)) {
            throw new Error((body && body.error) || 'HTTP ' + response.status)
          }
          return body
        })
      })
    }

    function getJson(path) {
      return fetch(apiUrl(path), { cache: 'no-store', headers: { accept: 'application/json' } }).then(
        function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status)
          return response.json()
        },
      )
    }

    /* ── 样式 ──────────────────────────────────────────────────────────── */

    var CSS = [
      '.ccd_root{display:flex;flex-direction:column;height:100%;min-height:0;box-sizing:border-box;color:var(--dsw-alias-label-primary)}',
      '.ccd_scroll{flex:1 1 auto;min-height:0;overflow-y:auto;padding:18px 20px 14px;display:flex;flex-direction:column;gap:14px}',
      '.ccd_head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap}',
      '.ccd_title{display:flex;align-items:center;gap:10px;font-size:19px;font-weight:600;letter-spacing:-.2px}',
      '.ccd_sub{color:var(--dsw-alias-label-tertiary);font-size:12.5px;line-height:19px;margin-top:4px}',

      '.ccd_disk{display:flex;align-items:center;gap:18px;flex-wrap:wrap;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;padding:14px 16px;background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-button-elevated-fill))}',
      '.ccd_diskNum{font-size:26px;font-weight:650;line-height:1;letter-spacing:-.6px}',
      '.ccd_diskUnit{font-size:13px;font-weight:500;color:var(--dsw-alias-label-tertiary);margin-left:3px}',
      '.ccd_diskMeta{color:var(--dsw-alias-label-tertiary);font-size:12px;margin-top:6px}',
      '.ccd_bar{flex:1 1 260px;min-width:180px;height:8px;border-radius:999px;background:var(--dsw-alias-border-l2);overflow:hidden;position:relative}',
      '.ccd_barFill{height:100%;border-radius:999px;transition:width .45s ease}',
      '.ccd_barSafe{background:var(--dsw-alias-state-success-primary,#2e9e5b)}',
      '.ccd_barWarn{background:var(--dsw-alias-state-warning-primary,#c9971f)}',
      '.ccd_barDanger{background:var(--dsw-alias-state-error-primary,#d4453c)}',

      '.ccd_actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.ccd_btn{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 14px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;cursor:pointer;transition:background .15s,border-color .15s;white-space:nowrap}',
      '.ccd_btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}',
      '.ccd_btn:disabled{opacity:.45;cursor:not-allowed}',
      '.ccd_btnPrimary{background:var(--dsw-alias-state-error-primary,#d4453c);border-color:transparent;color:#fff;font-weight:600}',
      '.ccd_btnPrimary:hover:not(:disabled){filter:brightness(1.08);background:var(--dsw-alias-state-error-primary,#d4453c)}',
      '.ccd_btnSm{height:26px;padding:0 9px;font-size:11.5px;border-radius:6px}',
      '.ccd_btnDanger{border-color:var(--dsw-alias-state-error-primary,#d4453c);color:var(--dsw-alias-state-error-primary,#d4453c)}',
      '.ccd_btnDanger:hover:not(:disabled){background:rgba(212,69,60,.08)}',

      '.ccd_stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}',
      '.ccd_stat{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:11px 13px;background:var(--dsw-alias-bg-layer-1)}',
      '.ccd_statK{font-size:11.5px;color:var(--dsw-alias-label-tertiary);display:flex;align-items:center;gap:6px}',
      '.ccd_statV{font-size:18px;font-weight:640;margin-top:5px;letter-spacing:-.3px}',
      '.ccd_dot{width:7px;height:7px;border-radius:50%;flex:none}',
      '.ccd_dotSafe{background:var(--dsw-alias-state-success-primary,#2e9e5b)}',
      '.ccd_dotWarn{background:var(--dsw-alias-state-warning-primary,#c9971f)}',
      '.ccd_dotLock{background:var(--dsw-alias-label-tertiary)}',

      '.ccd_sectionTitle{font-size:13px;font-weight:600;color:var(--dsw-alias-label-secondary);margin:4px 0 0}',
      '.ccd_group{border:1px solid var(--dsw-alias-border-l2);border-radius:11px;overflow:hidden;background:var(--dsw-alias-bg-layer-1)}',
      '.ccd_catHead{display:flex;align-items:center;gap:10px;padding:10px 13px;cursor:pointer;user-select:none;border-bottom:1px solid transparent;flex-wrap:wrap}',
      '.ccd_catHead:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.ccd_catHead[data-open="1"]{border-bottom-color:var(--dsw-alias-border-l2)}',
      '.ccd_caret{width:12px;flex:none;color:var(--dsw-alias-label-tertiary);transition:transform .16s;font-size:10px}',
      '.ccd_catHead[data-open="1"] .ccd_caret{transform:rotate(90deg)}',
      '.ccd_catTitle{font-size:13px;font-weight:560;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.ccd_catNote{font-size:11.5px;color:var(--dsw-alias-label-tertiary);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.ccd_catSize{font-size:12.5px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary);flex:none}',
      '.ccd_catCount{font-size:11.5px;color:var(--dsw-alias-label-tertiary);flex:none}',
      '.ccd_catOps{display:flex;align-items:center;gap:6px;flex:none}',

      '.ccd_rows{border-top:1px solid var(--dsw-alias-border-l2);max-height:420px;overflow:auto}',
      '.ccd_row{display:flex;align-items:center;gap:9px;padding:7px 13px;border-bottom:1px solid var(--dsw-alias-border-l2);font-size:12.5px}',
      '.ccd_row:last-child{border-bottom:0}',
      '.ccd_row:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.ccd_rowPath{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11.5px;color:var(--dsw-alias-label-secondary)}',
      '.ccd_rowSize{flex:none;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary);font-size:11.5px}',
      '.ccd_check{flex:none;width:15px;height:15px;margin:0;accent-color:var(--dsw-alias-brand-primary,#3b82f6);cursor:pointer}',
      '.ccd_check:disabled{cursor:not-allowed;opacity:.35}',
      '.ccd_lockTag{flex:none;font-size:11px;color:var(--dsw-alias-label-tertiary);padding:2px 7px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2)}',

      '.ccd_empty{padding:34px 10px;text-align:center;color:var(--dsw-alias-label-tertiary);font-size:13px}',
      '.ccd_err{margin-top:8px;padding:9px 12px;border-radius:8px;border:1px solid var(--dsw-alias-state-error-primary,#d4453c);color:var(--dsw-alias-state-error-primary,#d4453c);font-size:12.5px;line-height:18px;white-space:pre-line}',
      '.ccd_ok{margin-top:8px;padding:9px 12px;border-radius:8px;border:1px solid var(--dsw-alias-state-success-primary,#2e9e5b);color:var(--dsw-alias-state-success-primary,#2e9e5b);font-size:12.5px;line-height:18px}',
      '.ccd_progress{font-size:12px;color:var(--dsw-alias-label-tertiary);display:flex;align-items:center;gap:7px}',
      '.ccd_spin{width:12px;height:12px;border-radius:50%;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-label-secondary);animation:ccdspin .8s linear infinite;flex:none}',
      '@keyframes ccdspin{to{transform:rotate(360deg)}}',

      '.ccd_log{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;overflow:hidden}',
      '.ccd_logRow{display:flex;align-items:center;gap:10px;padding:7px 12px;font-size:12px;border-bottom:1px solid var(--dsw-alias-border-l2)}',
      '.ccd_logRow:last-child{border-bottom:0}',
      '.ccd_logTime{color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums;flex:none}',
      '.ccd_logFreed{font-weight:600;color:var(--dsw-alias-state-success-primary,#2e9e5b);flex:none}',
      '.ccd_logMeta{color:var(--dsw-alias-label-tertiary);flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',

      '.ccd_pill{display:inline-flex;align-items:center;gap:5px;height:19px;padding:0 7px;border-radius:999px;font-size:11px;font-weight:560;flex:none}',
      '.ccd_pillSafe{background:rgba(46,158,91,.14);color:var(--dsw-alias-state-success-primary,#2e9e5b)}',
      '.ccd_pillWarn{background:rgba(201,151,31,.16);color:var(--dsw-alias-state-warning-primary,#c9971f)}',
      '.ccd_pillLock{background:rgba(128,128,128,.16);color:var(--dsw-alias-label-tertiary)}',

      '.ccd_stickyBar{flex:0 0 auto;padding:10px 20px 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;border-top:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-button-elevated-fill))}',
      '.ccd_stickyInfo{flex:1;min-width:0;font-size:12.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.ccd_confirmBar{display:flex;align-items:center;gap:8px;padding:8px 13px;border-top:1px solid var(--dsw-alias-border-l2);background:rgba(212,69,60,.06);font-size:12px;flex-wrap:wrap}',
    ].join('')

    function installStyles() {
      try {
        if (typeof document === 'undefined') return
        if (document.getElementById('ccd-style')) return
        var tag = document.createElement('style')
        tag.id = 'ccd-style'
        tag.textContent = CSS
        ;(document.head || document.documentElement).appendChild(tag)
      } catch (e) {
        /* 样式装不上不影响功能 */
      }
    }

    /* ── 组件 ──────────────────────────────────────────────────────────── */

    var h = React.createElement
    var useState = React.useState
    var useEffect = React.useEffect
    var useCallback = React.useCallback
    var useMemo = React.useMemo
    var useRef = React.useRef

    /** 磁盘容量条。 */
    function DiskCard(props) {
      var disk = props.disk
      if (!disk) {
        return h('div', { className: 'ccd_disk' }, h('div', { className: 'ccd_diskMeta' }, '读取 C 盘容量失败'))
      }
      var usedPct = Math.max(0, Math.min(100, 100 - disk.percent))
      var cls = usedPct >= 90 ? 'ccd_barDanger' : usedPct >= 75 ? 'ccd_barWarn' : 'ccd_barSafe'
      return h(
        'div',
        { className: 'ccd_disk' },
        h(
          'div',
          { style: { flex: '0 0 auto' } },
          h(
            'div',
            { className: 'ccd_diskNum' },
            (disk.free / 1073741824).toFixed(1),
            h('span', { className: 'ccd_diskUnit' }, 'GB 可用'),
          ),
          h('div', { className: 'ccd_diskMeta' }, '共 ' + (disk.size / 1073741824).toFixed(1) + ' GB · 已用 ' + (disk.used / 1073741824).toFixed(1) + ' GB'),
        ),
        h('div', { className: 'ccd_bar' }, h('div', { className: 'ccd_barFill ' + cls, style: { width: usedPct.toFixed(1) + '%' } })),
        h('div', { className: 'ccd_diskMeta', style: { flex: '0 0 auto' } }, '已用 ' + usedPct.toFixed(1) + '%'),
      )
    }

    /** 三档汇总卡。 */
    function StatsRow(props) {
      var totals = props.totals
      if (!totals) return null
      var items = [
        { key: 'safe', label: '可直接删除', dot: 'ccd_dotSafe', value: totals.safe },
        { key: 'caution', label: '可删但会重建', dot: 'ccd_dotWarn', value: totals.caution },
        { key: 'locked', label: '禁止删除', dot: 'ccd_dotLock', value: totals.locked },
      ]
      return h(
        'div',
        { className: 'ccd_stats' },
        items.map(function (item) {
          return h(
            'div',
            { className: 'ccd_stat', key: item.key },
            h('div', { className: 'ccd_statK' }, h('span', { className: 'ccd_dot ' + item.dot }), item.label),
            h('div', { className: 'ccd_statV' }, fmtBytes(item.value)),
          )
        }),
        h(
          'div',
          { className: 'ccd_stat' },
          h('div', { className: 'ccd_statK' }, '本次可回收合计'),
          h('div', { className: 'ccd_statV', style: { color: 'var(--dsw-alias-state-success-primary,#2e9e5b)' } }, fmtBytes(totals.reclaimable)),
        ),
      )
    }

    /**
     * 一个分类：表头可点击折叠/展开；展开后列出该分类下所有被标记的文件。
     * 可删除的分类带「清理此类」按钮，每一行带「删除」按钮。
     */
    function CategoryBlock(props) {
      var category = props.category
      var selected = props.selected
      var onToggleItem = props.onToggleItem
      var onToggleCategory = props.onToggleCategory
      var open = props.open
      var onToggleOpen = props.onToggleOpen
      var onDeleteRow = props.onDeleteRow
      var onDeleteCategory = props.onDeleteCategory
      var confirmOpen = props.confirmOpen
      var onRequestCategory = props.onRequestCategory
      var onCancelCategory = props.onCancelCategory
      var busy = props.busy

      var risk = category.risk
      var pillCls = risk === 'safe' ? 'ccd_pillSafe' : risk === 'caution' ? 'ccd_pillWarn' : 'ccd_pillLock'
      var deletable = category.deletable && risk !== 'locked'
      var entries = category.entries || []
      var allChecked = deletable && entries.length > 0 && entries.every(function (e) { return selected.has(e.path) })

      var headerChildren = [
        h('span', { className: 'ccd_caret', key: 'caret' }, '\u25B6'),
      ]
      if (deletable) {
        headerChildren.push(
          h('input', {
            key: 'check',
            type: 'checkbox',
            className: 'ccd_check',
            checked: allChecked,
            onClick: function (event) { event.stopPropagation() },
            onChange: function () { onToggleCategory(category, !allChecked) },
            'aria-label': '全选 ' + category.title,
          }),
        )
      } else {
        headerChildren.push(h('span', { key: 'spacer', style: { width: '15px', flex: 'none' } }))
      }
      headerChildren.push(
        h(
          'div',
          { key: 'title', style: { flex: '1', minWidth: '0' } },
          h('div', { className: 'ccd_catTitle' }, category.title),
          h('div', { className: 'ccd_catNote' }, category.note || ''),
        ),
      )
      headerChildren.push(h('span', { key: 'pill', className: 'ccd_pill ' + pillCls }, RISK_LABEL[risk] || risk))
      headerChildren.push(h('span', { key: 'count', className: 'ccd_catCount' }, entries.length + ' 项'))
      headerChildren.push(h('span', { key: 'size', className: 'ccd_catSize' }, fmtBytes(category.bytes)))
      if (deletable) {
        headerChildren.push(
          h(
            'span',
            { key: 'ops', className: 'ccd_catOps' },
            h(
              'button',
              {
                type: 'button',
                className: 'ccd_btn ccd_btnSm ccd_btnDanger',
                disabled: busy || entries.length === 0,
                onClick: function (event) {
                  event.stopPropagation()
                  if (confirmOpen) onDeleteCategory(category)
                  else onRequestCategory(category)
                },
              },
              confirmOpen ? '确认清理' : '清理此类',
            ),
          ),
        )
      } else {
        headerChildren.push(h('span', { key: 'lock', className: 'ccd_lockTag' }, '只读'))
      }

      var rows = open
        ? h(
            'div',
            { className: 'ccd_rows' },
            entries.length === 0
              ? h('div', { className: 'ccd_empty' }, '这个分类下没有文件')
              : entries.map(function (entry) {
                  var checked = selected.has(entry.path)
                  return h(
                    'div',
                    { className: 'ccd_row', key: entry.path },
                    deletable
                      ? h('input', {
                          type: 'checkbox',
                          className: 'ccd_check',
                          checked: checked,
                          onChange: function () { onToggleItem(entry, category) },
                          'aria-label': '选择 ' + entry.path,
                        })
                      : h('span', { style: { width: '15px', flex: 'none' } }),
                    h('span', { className: 'ccd_rowPath', title: entry.path }, entry.path),
                    h('span', { className: 'ccd_rowSize' }, fmtBytes(entry.bytes)),
                    deletable
                      ? h(
                          'button',
                          {
                            type: 'button',
                            className: 'ccd_btn ccd_btnSm ccd_btnDanger',
                            disabled: busy,
                            onClick: function () { onDeleteRow(entry, category) },
                          },
                          '删除',
                        )
                      : null,
                  )
                }),
            category.truncated
              ? h('div', { className: 'ccd_empty', style: { padding: '10px' } }, '条目过多，仅显示前 ' + entries.length + ' 项')
              : null,
          )
        : null

      var confirmBar = confirmOpen
        ? h(
            'div',
            { className: 'ccd_confirmBar' },
            h(
              'span',
              null,
              '将把「' + category.title + '」下 ' + entries.length + ' 项（' + fmtBytes(category.bytes) + '）送模型复核后删除，是否继续？',
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'ccd_btn ccd_btnSm ccd_btnPrimary',
                disabled: busy,
                onClick: function () { onDeleteCategory(category) },
              },
              busy ? '处理中…' : '确认删除',
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'ccd_btn ccd_btnSm',
                disabled: busy,
                onClick: onCancelCategory,
              },
              '取消',
            ),
          )
        : null

      return h(
        'div',
        { className: 'ccd_group' },
        h(
          'div',
          { className: 'ccd_catHead', 'data-open': open ? '1' : '0', onClick: onToggleOpen },
          headerChildren,
        ),
        confirmBar,
        rows,
      )
    }

    /** 删除总结卡。 */
    function SummaryCard(props) {
      var result = props.result
      if (!result) return null
      var freed = result.freed || 0
      var deleted = result.deleted || []
      var failed = result.failed || []
      var skipped = result.skipped || []
      return h(
        'div',
        { className: 'ccd_group' },
        h(
          'div',
          { style: { padding: '12px 14px', borderBottom: '1px solid var(--dsw-alias-border-l2)' } },
          h('div', { style: { fontSize: '13px', fontWeight: '600' } }, '删除总结'),
          h(
            'div',
            { style: { fontSize: '12px', color: 'var(--dsw-alias-label-tertiary)', marginTop: '5px', lineHeight: '19px' } },
            '已删除 ' + deleted.length + ' 项，释放 ' + fmtBytes(freed) +
              '；模型拦截 ' + skipped.length + ' 项；失败 ' + failed.length + ' 项。' +
              (result.model ? ' 复核模型：' + result.model : ''),
          ),
        ),
        failed.length > 0
          ? h(
              'div',
              { className: 'ccd_rows' },
              failed.map(function (item) {
                return h(
                  'div',
                  { className: 'ccd_row', key: 'f-' + item.path },
                  h('span', { className: 'ccd_pill ccd_pillLock' }, '失败'),
                  h('span', { className: 'ccd_rowPath', title: item.path }, item.path),
                  h('span', { className: 'ccd_rowSize' }, item.reason || ''),
                )
              }),
            )
          : null,
        skipped.length > 0
          ? h(
              'div',
              { className: 'ccd_rows' },
              skipped.map(function (item) {
                return h(
                  'div',
                  { className: 'ccd_row', key: 's-' + item.path },
                  h('span', { className: 'ccd_pill ccd_pillWarn' }, '拦截'),
                  h('span', { className: 'ccd_rowPath', title: item.path }, item.path),
                  h('span', { className: 'ccd_rowSize' }, item.reason || ''),
                )
              }),
            )
          : null,
      )
    }

    /* ── 主面板 ────────────────────────────────────────────────────────── */

    /** 从 scan 结果里剔除已删除的条目，并重算合计。 */
    function pruneScan(scan, deletedPaths) {
      if (!scan) return scan
      var set = new Set(deletedPaths)
      var changed = false
      var cats = scan.categories.map(function (category) {
        var entries = (category.entries || []).filter(function (entry) { return !set.has(entry.path) })
        if (entries.length === (category.entries || []).length) return category
        changed = true
        var bytes = entries.reduce(function (sum, entry) { return sum + entry.bytes }, 0)
        return Object.assign({}, category, {
          entries: entries,
          bytes: bytes,
          count: entries.length,
          truncated: false,
        })
      })
      if (!changed) return scan
      var sumOf = function (risk) {
        return cats.filter(function (c) { return c.risk === risk }).reduce(function (s, c) { return s + c.bytes }, 0)
      }
      var safe = sumOf('safe')
      var caution = sumOf('caution')
      var locked = sumOf('locked')
      return Object.assign({}, scan, {
        categories: cats,
        totals: { safe: safe, caution: caution, locked: locked, reclaimable: safe + caution },
      })
    }

    function CleanDiskPanel() {
      var state = useState({ phase: 'idle', scan: null, disk: null, recent: [] })
      var view = state[0]
      var setView = state[1]

      var scanState = useState({ running: false, done: 0, total: 0, title: '' })
      var progress = scanState[0]
      var setProgress = scanState[1]

      var delState = useState({ running: false, result: null, error: null })
      var deletion = delState[0]
      var setDeletion = delState[1]

      var selState = useState(function () { return new Set() })
      var selected = selState[0]
      var setSelected = selState[1]

      // 默认全部展开；这里记录被用户折叠起来的分类
      var closedState = useState(function () { return new Set() })
      var closedCats = closedState[0]
      var setClosedCats = closedState[1]

      // 正在等待二次确认的分类 id
      var confirmState = useState(null)
      var confirmCat = confirmState[0]
      var setConfirmCat = confirmState[1]

      var alive = useRef(true)
      useEffect(function () {
        alive.current = true
        return function () { alive.current = false }
      }, [])

      /** 只读一次：上次扫描结果 + 容量 + 日志。没有轮询。 */
      var load = useCallback(function () {
        return getJson(STATE_PATH)
          .then(function (body) {
            if (!alive.current) return
            setView(function (prev) {
              return { phase: 'ready', scan: body.scan || null, disk: body.disk || null, recent: body.recent || [] }
            })
          })
          .catch(function (error) {
            if (!alive.current) return
            setView(function (prev) {
              return { phase: 'error', scan: prev.scan, disk: prev.disk, recent: prev.recent, error: String(error.message || error) }
            })
          })
      }, [])

      useEffect(function () { load() }, [load])

      /** 手动刷新：唯一触发扫描的入口。 */
      var refresh = useCallback(function () {
        if (progress.running || deletion.running) return
        setProgress({ running: true, done: 0, total: 0, title: '正在扫描…' })
        setDeletion({ running: false, result: null, error: null })
        setConfirmCat(null)
        postJson(SCAN_PATH, {})
          .then(function (body) {
            if (!alive.current) return
            setView(function (prev) {
              return { phase: 'ready', scan: body.scan, disk: body.scan.disk || prev.disk, recent: prev.recent }
            })
            setSelected(new Set())
            setClosedCats(new Set())
          })
          .catch(function (error) {
            if (!alive.current) return
            setView(function (prev) {
              return { phase: 'error', scan: prev.scan, disk: prev.disk, recent: prev.recent, error: String(error.message || error) }
            })
          })
          .then(function () {
            if (!alive.current) return
            setProgress({ running: false, done: 0, total: 0, title: '' })
            return load()
          })
      }, [progress.running, deletion.running, load])

      var toggleItem = useCallback(function (entry) {
        setSelected(function (prev) {
          var next = new Set(prev)
          if (next.has(entry.path)) next.delete(entry.path)
          else next.add(entry.path)
          return next
        })
      }, [])

      var toggleCategory = useCallback(function (category, on) {
        setSelected(function (prev) {
          var next = new Set(prev)
          ;(category.entries || []).forEach(function (entry) {
            if (on) next.add(entry.path)
            else next.delete(entry.path)
          })
          return next
        })
      }, [])

      var toggleOpen = useCallback(function (id) {
        setClosedCats(function (prev) {
          var next = new Set(prev)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
      }, [])

      /** 删除一批路径：后端先让模型复核，再删放行的。 */
      var runDelete = useCallback(function (paths) {
        if (progress.running || deletion.running || paths.length === 0) return
        setDeletion({ running: true, result: null, error: null })
        setConfirmCat(null)
        postJson(DELETE_PATH, { items: paths.map(function (p) { return { path: p } }) })
          .then(function (body) {
            if (!alive.current) return
            setDeletion({ running: false, result: body, error: null })
            setSelected(new Set())
            var removed = (body.deleted || []).map(function (item) { return item.path })
            setView(function (prev) {
              if (!prev.scan || removed.length === 0) return prev
              return Object.assign({}, prev, { scan: pruneScan(prev.scan, removed) })
            })
            return load()
          })
          .catch(function (error) {
            if (!alive.current) return
            setDeletion({ running: false, result: null, error: String(error.message || error) })
          })
      }, [progress.running, deletion.running, load])

      var scan = view.scan
      var groups = useMemo(function () {
        if (!scan) return []
        var out = []
        RISK_ORDER.forEach(function (risk) {
          var cats = scan.categories.filter(function (c) { return c.risk === risk })
          if (cats.length === 0) return
          out.push({ risk: risk, cats: cats })
        })
        return out
      }, [scan])

      var selectedBytes = useMemo(function () {
        if (!scan) return 0
        var total = 0
        scan.categories.forEach(function (category) {
          if (category.risk === 'locked') return
          ;(category.entries || []).forEach(function (entry) {
            if (selected.has(entry.path)) total += entry.bytes
          })
        })
        return total
      }, [scan, selected])

      /** 全选所有可清理项（safe + caution）。 */
      var selectAllReclaimable = useCallback(function () {
        if (!scan) return
        var next = new Set()
        scan.categories.forEach(function (category) {
          if (category.risk === 'locked') return
          ;(category.entries || []).forEach(function (entry) { next.add(entry.path) })
        })
        setSelected(next)
      }, [scan])

      var clearSelection = useCallback(function () { setSelected(new Set()) }, [])

      var busy = progress.running || deletion.running

      var header = h(
        'div',
        { className: 'ccd_head' },
        h(
          'div',
          null,
          h('div', { className: 'ccd_title' }, 'C 盘清理'),
          h(
            'div',
            { className: 'ccd_sub' },
            scan
              ? '上次扫描 ' + new Date(scan.scannedAt).toLocaleString() + ' · 耗时 ' + (scan.elapsedMs / 1000).toFixed(1) + ' 秒'
              : '还没有扫描过。点「刷新扫描」开始。',
          ),
        ),
        h(
          'div',
          { className: 'ccd_actions' },
          h(
            'button',
            { type: 'button', className: 'ccd_btn', onClick: refresh, disabled: busy },
            progress.running ? '扫描中…' : '刷新扫描',
          ),
        ),
      )

      var body = []
      body.push(h(DiskCard, { key: 'disk', disk: view.disk || (scan && scan.disk) }))

      if (progress.running) {
        body.push(
          h(
            'div',
            { className: 'ccd_progress', key: 'prog' },
            h('span', { className: 'ccd_spin' }),
            '正在扫描：' + (progress.title || '准备中'),
          ),
        )
      }

      if (view.error) body.push(h('div', { className: 'ccd_err', key: 'err' }, view.error))
      if (deletion.error) body.push(h('div', { className: 'ccd_err', key: 'derr' }, deletion.error))

      if (deletion.result) {
        body.push(h(SummaryCard, { key: 'summary', result: deletion.result }))
      }

      if (scan) {
        body.push(h(StatsRow, { key: 'stats', totals: scan.totals }))
        groups.forEach(function (group) {
          body.push(
            h(
              'div',
              { key: 'g-' + group.risk },
              h('div', { className: 'ccd_sectionTitle', style: { margin: '10px 0 7px' } },
                RISK_LABEL[group.risk] + ' · ' + RISK_HINT[group.risk]),
            ),
          )
          group.cats.forEach(function (category) {
            body.push(
              h(CategoryBlock, {
                key: category.id,
                category: category,
                selected: selected,
                open: !closedCats.has(category.id),
                confirmOpen: confirmCat === category.id,
                busy: busy,
                onToggleOpen: function () { toggleOpen(category.id) },
                onToggleItem: toggleItem,
                onToggleCategory: toggleCategory,
                onRequestCategory: function (cat) { setConfirmCat(cat.id) },
                onCancelCategory: function () { setConfirmCat(null) },
                onDeleteCategory: function (cat) {
                  runDelete((cat.entries || []).map(function (e) { return e.path }))
                },
                onDeleteRow: function (entry) { runDelete([entry.path]) },
              }),
            )
          })
        })
      } else if (!progress.running) {
        body.push(h('div', { className: 'ccd_empty', key: 'empty' }, '还没有扫描结果。点右上角「刷新扫描」。'))
      }

      var recent = view.recent || []
      if (recent.length > 0) {
        body.push(h('div', { className: 'ccd_sectionTitle', key: 'logt', style: { margin: '14px 0 7px' } }, '最近删除记录'))
        body.push(
          h(
            'div',
            { className: 'ccd_log', key: 'log' },
            recent.slice(0, 8).map(function (row, index) {
              return h(
                'div',
                { className: 'ccd_logRow', key: 'l-' + index },
                h('span', { className: 'ccd_logTime' }, new Date(row.at).toLocaleString()),
                h('span', { className: 'ccd_logFreed' }, fmtBytes(row.freed)),
                h(
                  'span',
                  { className: 'ccd_logMeta' },
                  '删除 ' + row.deletedCount + ' · 拦截 ' + row.skippedCount + ' · 失败 ' + row.failedCount +
                    (row.model ? ' · ' + row.model : ''),
                ),
              )
            }),
          ),
        )
      }

      // 底部常驻操作栏：选中信息 + 清理按钮，始终可见
      var stickyBar = scan
        ? h(
            'div',
            { className: 'ccd_stickyBar' },
            h(
              'div',
              { className: 'ccd_stickyInfo' },
              selected.size > 0
                ? '已选 ' + selected.size + ' 项 / ' + fmtBytes(selectedBytes)
                : '未选中任何项。点分类右侧「清理此类」，或勾选后点右侧按钮。',
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'ccd_btn ccd_btnSm',
                onClick: selectAllReclaimable,
                disabled: busy,
              },
              '全选可清理项',
            ),
            selected.size > 0
              ? h(
                  'button',
                  { type: 'button', className: 'ccd_btn ccd_btnSm', onClick: clearSelection, disabled: busy },
                  '清空选择',
                )
              : null,
            h(
              'button',
              {
                type: 'button',
                className: 'ccd_btn ccd_btnPrimary',
                onClick: function () { runDelete(Array.from(selected)) },
                disabled: busy || selected.size === 0,
              },
              deletion.running ? '模型复核中…' : selected.size > 0 ? '清理选中 (' + selected.size + ' 项)' : '清理选中',
            ),
          )
        : null

      return h(
        'div',
        { className: 'ccd_root' },
        h('div', { className: 'ccd_scroll' }, header, body),
        stickyBar,
      )
    }

    /* ── 注册 ──────────────────────────────────────────────────────────── */

    /**
     * 侧栏行的图标。dsh-better-sidebar 的 panellist 行要一个 icon，
     * 拿不到它的图标库时就退回一个内联 SVG（硬盘形状），保证行不会因为缺图标而消失。
     */
    function CcdIcon(props) {
      var size = props && typeof props.size === 'number' ? props.size : 16
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 16 16',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.3,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
        },
        h('rect', { x: 2, y: 3.5, width: 12, height: 9, rx: 2 }),
        h('line', { x1: 2, y1: 9, x2: 14, y2: 9 }),
        h('circle', { cx: 5, cy: 6.2, r: 0.9, fill: 'currentColor', stroke: 'none' }),
      )
    }

    var inject = ['slots']

    function apply(ctx) {
      installStyles()
      var disposers = []
      var layout = null

      // layout 服务用来在点击侧栏行时把主面板切过去
      try {
        if (typeof ctx.inject === 'function') {
          ctx.inject(['layout'], function (scope) {
            if (scope && scope.layout) layout = scope.layout
          })
        }
      } catch (e) {
        /* 没有 layout 服务时，行仍然可点，只是不会自动切面板 */
      }

      function openPanel() {
        try {
          if (layout && typeof layout.selectPanel === 'function') {
            layout.selectPanel(PANEL_ID)
            return
          }
        } catch (e) {
          /* ignore */
        }
      }

      // 侧栏入口行（id 必须与 main 面板的 key 相同，点行才会切到面板）
      try {
        disposers.push(
          ctx.slots.inject('sidebar.panellist', function () {
            return ctx.slots.register(
              {
                name: 'sidebar.panellist',
                id: PANEL_ID,
                order: 58,
                label: function () { return 'C 盘清理' },
                icon: function (size) { return h(CcdIcon, { size: size }) },
              },
              function PanellistRow() {
                return h(CcdIcon, { size: 16 })
              },
            )
          }),
        )
      } catch (error) {
        try { console.error('[clean-cdisk] panellist registration failed:', error) } catch (e) { /* ignore */ }
      }

      // 主面板
      try {
        disposers.push(
          ctx.slots.inject('main', function () {
            return ctx.slots.register(
              { name: 'main', key: PANEL_ID },
              function MainPanel() { return h(CleanDiskPanel, null) },
            )
          }),
        )
      } catch (error) {
        try { console.error('[clean-cdisk] main registration failed:', error) } catch (e) { /* ignore */ }
      }

      // 面板已经注册好，主动切过去一次（用户点行时 layout 也会处理）
      openPanel()

      return function () {
        disposers.forEach(function (dispose) {
          try { if (typeof dispose === 'function') dispose() } catch (e) { /* ignore */ }
        })
      }
    }

    exports.apply = apply
    exports.inject = inject
    exports.__internals = {
      CleanDiskPanel: CleanDiskPanel,
      CategoryBlock: CategoryBlock,
      fmtBytes: fmtBytes,
      pruneScan: pruneScan,
      STATE_PATH: STATE_PATH,
      SCAN_PATH: SCAN_PATH,
      DELETE_PATH: DELETE_PATH,
    }
    return exports
  },
})
