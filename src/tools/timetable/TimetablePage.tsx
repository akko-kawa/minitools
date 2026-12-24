import { useCallback, useEffect, useMemo, useState } from 'react'
import AdSlot from '../../components/AdSlot'
import ToolCard from '../../components/ToolCard'
import { tools } from '../../data/tools'
import { usePageMeta } from '../../hooks/usePageMeta'
import { downloadBlob, XLSX_MIME } from '../../lib/download'
import { copyText } from '../../lib/exportSvgPng'
import Guide from './Guide'
import ToolDates from '../../components/ToolDates'
import ToolSupplement from '../../components/ToolSupplement'
import ToolScreenshots from '../../components/ToolScreenshots'
import { MAX_ROWS, computeTimes, dateLabel, fmtDur, fmtTime, newRow, sanitize, targetDiff, timetableText, type Row, type Timetable } from './model'
import RowCard, { type RowAction } from './RowCard'
import { TEMPLATES } from './templates'

const TITLE = '進行表・タイムテーブル作成'
const SEO_TITLE = '進行表・タイムテーブル作成｜時刻を自動計算してExcel出力'
const STORAGE_KEY = 'minitools:timetable:v1'
const RELATED = ['venue-layout', 'group-maker']

function initial(): Timetable {
  try {
    const saved = sanitize(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null'))
    if (saved) return saved
  } catch {
    /* 保存データが壊れている・使えない場合はテンプレートから */
  }
  return { date: '', venue: '', ...TEMPLATES[1].make() }
}

const input =
  'h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100'
const label = 'mb-1 block text-sm font-medium text-slate-600'

export default function TimetablePage() {
  usePageMeta({
    title: SEO_TITLE,
    description:
      '会議・研修・イベントの進行表（タイムテーブル）を作成。所要時間を入れるだけで開始・終了時刻を自動計算し、目標終了時刻との差も表示。時刻が数式で連動するExcel出力、テキストコピー、印刷に対応。データはブラウザ内にのみ保存。',
  })

  const [t, setT] = useState<Timetable>(initial)
  const [detailed, setDetailed] = useState(true)
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const [armed, setArmed] = useState<string | null>(null)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [dragOver, setDragOver] = useState<number | null>(null)
  const [saved, setSaved] = useState<boolean | null>(null)

  // 端末内（localStorage）に自動保存。サーバーには送らない
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(t))
        setSaved(true)
      } catch {
        setSaved(false)
      }
    }, 300)
    return () => window.clearTimeout(id)
  }, [t])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(''), 2200)
    return () => window.clearTimeout(id)
  }, [toast])

  const patch = (p: Partial<Timetable>) => setT((prev) => ({ ...prev, ...p }))
  const onChange = useCallback((id: string, p: Partial<Row>) => setT((prev) => ({ ...prev, rows: prev.rows.map((r) => (r.id === id ? { ...r, ...p } : r)) })), [])

  const onAction = useCallback((i: number, action: RowAction) => {
    setT((prev) => {
      const rows = [...prev.rows]
      if (action === 'up' && i > 0) [rows[i - 1], rows[i]] = [rows[i], rows[i - 1]]
      else if (action === 'down' && i < rows.length - 1) [rows[i], rows[i + 1]] = [rows[i + 1], rows[i]]
      else if (action === 'insert' && rows.length < MAX_ROWS) rows.splice(i + 1, 0, newRow())
      else if (action === 'duplicate' && rows.length < MAX_ROWS) rows.splice(i + 1, 0, { ...rows[i], id: newRow().id })
      else if (action === 'delete') rows.splice(i, 1)
      return { ...prev, rows }
    })
  }, [])

  const moveRow = (from: number, to: number) => {
    if (from === to) return
    setT((prev) => {
      const rows = [...prev.rows]
      const [r] = rows.splice(from, 1)
      rows.splice(to, 0, r)
      return { ...prev, rows }
    })
  }

  const applyTemplate = (i: number) => {
    const hasData = t.rows.some((r) => r.title.trim() || r.owner.trim() || r.note.trim())
    if (hasData && !window.confirm('現在の進行表を上書きしますか？（開催日・会場名は残ります）')) return
    setT({ date: t.date, venue: t.venue, ...TEMPLATES[i].make() })
  }
  const clearAll = () => {
    if (!window.confirm('進行表をすべてクリアして、新しく作成しますか？')) return
    setT({ title: '', date: '', venue: '', start: '13:00', targetEnd: '', rows: [newRow({ min: '10' })] })
  }

  const { rows, startMin, endMin, total } = useMemo(() => computeTimes(t), [t])
  const diff = targetDiff(t, endMin)
  const diffView =
    diff === null
      ? null
      : diff > 0
        ? { text: `残り${diff}分`, cls: diff < 5 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800' }
        : diff === 0
          ? { text: 'ぴったり', cls: 'bg-emerald-100 text-emerald-800' }
          : { text: `${-diff}分オーバー`, cls: 'bg-rose-100 text-rose-700' }

  const handleExcel = async () => {
    setBusy(true)
    try {
      const [mod, { buildTimetableXlsx }] = await Promise.all([import('exceljs'), import('./excel')])
      const ExcelJS = ((mod as unknown as { default?: typeof mod }).default ?? mod) as typeof mod
      downloadBlob(await buildTimetableXlsx(ExcelJS, t), `${(t.title.trim() || '進行表').replace(/[\\/:*?"<>|\s]+/g, '_')}.xlsx`, XLSX_MIME)
      setToast('Excelファイルを保存しました')
    } catch (e) {
      console.error(e)
      setToast('Excelファイルの作成に失敗しました')
    } finally {
      setBusy(false)
    }
  }

  const handleCopy = async () => setToast((await copyText(timetableText(t, detailed))) ? 'テキストをコピーしました' : 'コピーできませんでした')
  const related = tools.filter((x) => RELATED.includes(x.id))

  return (
    <div className="space-y-6 print:space-y-0">
      <header className="print:hidden">
        <h1 className="text-2xl font-bold leading-tight">{TITLE}</h1>
        <ToolDates toolId="timetable" />
        <p className="mt-2 text-sm text-slate-500">所要時間を入れるだけで、開始・終了時刻を自動計算。並べ替えても時刻がすぐに再計算されます。</p>
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          <span aria-hidden="true">🔒</span>
          <span>
            入力内容はこの端末のブラウザ（localStorage）にだけ自動保存され、<b>サーバーへは一切送信しません</b>。リロードしても消えません。
            {saved === false && <b className="text-rose-700">（このブラウザでは保存できない設定のため、リロードすると消えます）</b>}
          </span>
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr] print:block">
        {/* 基本情報 */}
        <div className="space-y-4 print:hidden">
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-700">基本情報</h2>
            <label className="block">
              <span className={label}>タイトル</span>
              <input value={t.title} maxLength={80} onChange={(e) => patch({ title: e.target.value })} placeholder="例：〇〇ワークショップ 進行表" className={input} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className={label}>開催日</span>
                <input type="date" value={t.date} onChange={(e) => patch({ date: e.target.value })} className={`${input} px-2`} />
              </label>
              <label className="block">
                <span className={label}>会場名（任意）</span>
                <input value={t.venue} maxLength={80} onChange={(e) => patch({ venue: e.target.value })} placeholder="例：第1会議室" className={input} />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className={label}>開始時刻</span>
                <input type="time" value={t.start} onChange={(e) => patch({ start: e.target.value })} className={`${input} px-2`} />
              </label>
              <label className="block">
                <span className={label}>目標終了（任意）</span>
                <input type="time" value={t.targetEnd} onChange={(e) => patch({ targetEnd: e.target.value })} className={`${input} px-2`} />
              </label>
            </div>
            {t.targetEnd && (
              <button type="button" onClick={() => patch({ targetEnd: '' })} className="-mt-1 text-xs text-slate-500 underline">
                目標終了時刻をなしにする
              </button>
            )}
          </section>

          <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-700">テンプレートから作る</h2>
            <div className="grid grid-cols-1 gap-2">
              {TEMPLATES.map((tp, i) => (
                <button key={tp.id} type="button" onClick={() => applyTemplate(i)} className="min-h-11 rounded-lg border border-teal-200 bg-teal-50/50 px-3 text-left text-sm font-medium text-teal-800 hover:bg-teal-50">
                  📋 {tp.label}
                </button>
              ))}
              <button type="button" onClick={clearAll} className="min-h-11 rounded-lg border border-slate-200 px-3 text-left text-sm text-slate-600 hover:bg-slate-50">
                🗑 クリア（白紙から作る）
              </button>
            </div>
          </section>
        </div>

        {/* 編集エリア */}
        <div className="min-w-0 space-y-4">
          <section aria-label="合計" className="sticky top-14 z-20 rounded-2xl bg-teal-700 p-4 text-white shadow-md print:hidden">
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
              <div>
                <div className="text-xs text-teal-100">合計所要時間</div>
                <div className="text-2xl font-bold tabular-nums sm:text-3xl">
                  {total}分<span className="ml-1.5 text-base font-medium text-teal-100">（{fmtDur(total)}）</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-teal-100">時間</div>
                <div className="text-xl font-bold tabular-nums">
                  {fmtTime(startMin)}〜{fmtTime(endMin)}
                </div>
              </div>
            </div>
            {diffView && (
              <div className={`mt-2 inline-block rounded-full px-3 py-1 text-sm font-bold ${diffView.cls}`}>
                目標 {t.targetEnd} まで：{diffView.text}
              </div>
            )}
          </section>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button type="button" onClick={handleExcel} disabled={busy || !rows.length} className="min-h-11 rounded-xl bg-[#1d6f42] px-4 text-sm font-bold text-white hover:brightness-110 disabled:opacity-40">
              {busy ? '作成中…' : 'Excel (.xlsx) で保存'}
            </button>
            <button type="button" onClick={handleCopy} disabled={!rows.length} className="min-h-11 rounded-xl border border-teal-600 bg-white px-4 text-sm font-bold text-teal-700 hover:bg-teal-50 disabled:opacity-40">
              テキストでコピー
            </button>
            <button type="button" onClick={() => window.print()} className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50">
              印刷する
            </button>
            <div className="flex rounded-lg bg-slate-100 p-1 text-xs" role="group" aria-label="コピー・印刷の内容">
              {[true, false].map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  aria-pressed={detailed === v}
                  onClick={() => setDetailed(v)}
                  className={`rounded-md px-2.5 py-1.5 font-medium ${detailed === v ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}`}
                >
                  {v ? '詳細版（担当・備考あり）' : '簡易版（配布用）'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 print:hidden" onDragEnd={() => (setDragFrom(null), setDragOver(null))}>
            {rows.map((r, i) => (
              <RowCard
                key={r.id}
                row={r}
                index={i}
                count={rows.length}
                onChange={onChange}
                onAction={onAction}
                armed={armed === r.id}
                dragOver={dragOver === i && dragFrom !== null && dragFrom !== i}
                onArm={setArmed}
                onDragStart={setDragFrom}
                onDragOverRow={setDragOver}
                onDrop={(to) => {
                  if (dragFrom !== null) moveRow(dragFrom, to)
                  setDragFrom(null)
                  setDragOver(null)
                  setArmed(null)
                }}
              />
            ))}
            {!rows.length && <p className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-6 text-center text-sm text-slate-400">行がありません。「行を追加」かテンプレートから始めてください。</p>}
            <button
              type="button"
              onClick={() => setT((prev) => ({ ...prev, rows: [...prev.rows, newRow()] }))}
              disabled={rows.length >= MAX_ROWS}
              className="min-h-12 w-full rounded-2xl border-2 border-dashed border-teal-300 text-sm font-bold text-teal-700 hover:bg-teal-50 disabled:opacity-40"
            >
              ＋ 行を追加
            </button>
            <p className="text-xs text-slate-400">↑↓ボタン、またはパソコンでは左端の ⋮⋮ をドラッグして並べ替えできます。並べ替えると全行の時刻が自動で再計算されます。</p>
          </div>

          {/* 印刷用の進行表 */}
          <div className="print-exact hidden print:block">
            <h2 className="text-[16pt] font-bold">{t.title.trim() || '進行表'}</h2>
            <p className="mt-0.5 text-[10pt]">
              {[dateLabel(t) && `開催日：${dateLabel(t)}`, t.venue.trim() && `会場：${t.venue.trim()}`, `時間：${fmtTime(startMin)}〜${fmtTime(endMin)}（合計${total}分）`]
                .filter(Boolean)
                .join('　')}
            </p>
            <table className="mt-2 w-full border-collapse text-[9.5pt]">
              <thead>
                <tr style={{ background: '#D9E1F2' }}>
                  {['No', '開始', '終了', '所要', 'プログラム内容', ...(detailed ? ['担当', '備考・準備物'] : [])].map((h) => (
                    <th key={h} className="border border-slate-500 px-1.5 py-1 text-center">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.id} style={{ background: r.kind === 'break' ? '#FFF2CC' : r.kind === 'prep' ? '#EDEDED' : undefined }} className="break-inside-avoid">
                    <td className="border border-slate-500 px-1 py-1 text-center">{i + 1}</td>
                    <td className="whitespace-nowrap border border-slate-500 px-1 py-1 text-center tabular-nums">{fmtTime(r.startMin)}</td>
                    <td className="whitespace-nowrap border border-slate-500 px-1 py-1 text-center tabular-nums">{fmtTime(r.endMin)}</td>
                    <td className="whitespace-nowrap border border-slate-500 px-1 py-1 text-center tabular-nums">{r.minutes}分</td>
                    <td className={`border border-slate-500 px-1.5 py-1 ${r.kind === 'main' ? 'font-bold' : ''}`}>{r.title}</td>
                    {detailed && (
                      <>
                        <td className="border border-slate-500 px-1.5 py-1">{r.owner}</td>
                        <td className="border border-slate-500 px-1.5 py-1">{r.note}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="print:hidden">
        <AdSlot slot="timetable-bottom" label="広告（ツール下部）" />
      </div>

      <ToolScreenshots toolId="timetable" />

      <section className="space-y-3 print:hidden" aria-label="関連ツール">
        <h2 className="text-lg font-bold text-slate-800">あわせて使える関連ツール</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {related.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>

      <ToolSupplement toolId="timetable" />

      <Guide />

      {toast && (
        <div role="status" className="fixed left-1/2 top-20 z-40 max-w-[90vw] -translate-x-1/2 rounded-full bg-slate-800 px-5 py-2.5 text-sm text-white shadow-lg print:hidden">
          {toast}
        </div>
      )}
    </div>
  )
}
