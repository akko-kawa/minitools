import { useEffect, useMemo, useState } from 'react'
import AdSlot from '../../components/AdSlot'
import ToolCard from '../../components/ToolCard'
import NumberField from '../../components/ui/NumberField'
import Segmented from '../../components/ui/Segmented'
import { tools } from '../../data/tools'
import { usePageMeta } from '../../hooks/usePageMeta'
import { BILLS, COINS, DENOMINATION_LABEL, cashText } from '../../lib/cash'
import { copyText } from '../../lib/exportSvgPng'
import Guide from './Guide'
import ToolDates from '../../components/ToolDates'
import ToolSupplement from '../../components/ToolSupplement'
import ToolScreenshots from '../../components/ToolScreenshots'
import {
  GRADES,
  MAX_AMOUNT,
  MAX_ROWS,
  calculate,
  defaultRules,
  fromSaved,
  initialState,
  memoText,
  newId,
  newRow,
  toSaved,
  yen,
  type GradeId,
  type Row,
  type Spare,
  type State,
} from './model'
import PersonRow from './PersonRow'

const TITLE = 'お年玉計算機'
const STORAGE_KEY = 'minitools:otoshidama:v1'
const RELATED = ['trip-split', 'wareki-age']

const SPARES: { value: Spare; label: string }[] = [
  { value: 0, label: 'なし' },
  { value: 1, label: '各1枚' },
  { value: 2, label: '各2枚' },
]

function initial(): State {
  try {
    const saved = fromSaved(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null'))
    if (saved) return saved
  } catch {
    /* 保存データが無い・使えない場合は初期値 */
  }
  return initialState()
}

const card = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm'
const cell = 'border border-slate-500 px-2 py-1'

export default function OtoshidamaPage() {
  usePageMeta({
    title: 'お年玉計算機｜総額と必要な新札の枚数を自動計算',
    description:
      '渡す相手の学年と人数を選ぶだけで、お年玉の総額と、1万円札・5千円札・千円札の新札が何枚必要かを自動計算。学年別の目安金額つき。ポチ袋ごとの中身の一覧、銀行で使える両替メモのコピー・印刷に対応した無料ツールです。',
  })

  const [s, setS] = useState<State>(initial)
  const [toast, setToast] = useState('')
  const [withLines, setWithLines] = useState(false)
  const [saved, setSaved] = useState<boolean | null>(null)

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(toSaved(s)))
        setSaved(true)
      } catch {
        setSaved(false)
      }
    }, 300)
    return () => window.clearTimeout(id)
  }, [s])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(''), 2400)
    return () => window.clearTimeout(id)
  }, [toast])

  const r = useMemo(() => calculate(s), [s])
  const coins = COINS.filter((c) => r.prepare[c] > 0)
  const related = tools.filter((x) => RELATED.includes(x.id))
  const full = s.rows.length >= MAX_ROWS

  const changeRow = (id: string, p: Partial<Row>) => setS((prev) => ({ ...prev, rows: prev.rows.map((x) => (x.id === id ? { ...x, ...p } : x)) }))
  const deleteRow = (id: string) => setS((prev) => ({ ...prev, rows: prev.rows.filter((x) => x.id !== id) }))
  const duplicateRow = (id: string) =>
    setS((prev) => {
      const i = prev.rows.findIndex((x) => x.id === id)
      if (i < 0 || prev.rows.length >= MAX_ROWS) return prev
      const rows = [...prev.rows]
      rows.splice(i + 1, 0, { ...rows[i], id: newId(), name: '' })
      return { ...prev, rows }
    })
  const addRow = (kind: GradeId) => setS((prev) => (prev.rows.length >= MAX_ROWS ? prev : { ...prev, rows: [...prev.rows, newRow({ kind })] }))
  const changeRule = (id: GradeId, v: string) => setS((prev) => ({ ...prev, rules: { ...prev.rules, [id]: v } }))
  const reset = () => {
    if (window.confirm('渡す相手と金額をすべて消して、最初の状態に戻しますか？')) setS(initialState())
  }
  const handleCopy = async () => setToast((await copyText(memoText(r, s.spare, withLines))) ? '両替メモをコピーしました' : 'コピーできませんでした')

  return (
    <div className="space-y-6 print:space-y-0">
      <header className="print:hidden">
        <h1 className="text-2xl font-bold leading-tight">{TITLE}</h1>
        <ToolDates toolId="otoshidama" />
        <p className="mt-2 text-sm text-slate-500">
          渡す相手の学年と人数を選ぶと、お年玉の総額と、銀行で用意する新札の枚数がすぐにわかります。金額は自由に変えられます。
        </p>
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          <span aria-hidden="true">🔒</span>
          <span>
            入力内容は<b>サーバーに送信されません</b>。学年・金額・人数はこの端末のブラウザ（localStorage）に保存され、<b>名前・メモは保存しません</b>（ページを閉じると消えます）。
            {saved === false && <b className="text-rose-700">このブラウザでは保存できない設定のため、閉じるとすべて消えます。</b>}
          </span>
        </p>
      </header>

      <div className="space-y-4 print:hidden">
        {/* 合計（スクロールしても見える） */}
        <section aria-label="お年玉の合計" className="sticky top-14 z-20 rounded-2xl bg-teal-700 px-4 py-3 text-white shadow-md">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-xs text-teal-100">お年玉の総額（{r.people}人）</div>
              <div className="text-3xl font-extrabold tabular-nums">{yen(r.total)}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-teal-100">必要な新札{s.spare > 0 && '（予備込み）'}</div>
              <div className="text-2xl font-extrabold tabular-nums">{r.billCount}枚</div>
            </div>
          </div>
        </section>

        {/* 渡す相手 */}
        <section className="space-y-2" aria-label="渡す相手">
          <h2 className="text-lg font-bold text-slate-800">渡す相手</h2>
          {s.rows.length ? (
            <ul className="grid gap-2">
              {s.rows.map((row, i) => (
                <PersonRow key={row.id} row={row} line={r.lines[i]} index={i} rules={s.rules} onChange={changeRow} onDuplicate={duplicateRow} onDelete={deleteRow} />
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-6 text-center text-sm text-slate-400">下のボタンから、渡す相手を追加してください。</p>
          )}
          <div className={card}>
            <p className="mb-2 text-sm font-bold text-slate-700">渡す相手を追加</p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {GRADES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => addRow(g.id)}
                  disabled={full}
                  className="min-h-11 rounded-lg border border-teal-200 bg-teal-50/50 px-2 text-sm font-medium text-teal-800 hover:bg-teal-50 disabled:opacity-40"
                >
                  ＋ {g.label}
                </button>
              ))}
            </div>
            {full && <p className="mt-2 text-sm text-amber-900">追加できるのは{MAX_ROWS}行までです。同じ金額の相手は「人数」でまとめられます。</p>}
          </div>
        </section>

        {/* 学年ごとの金額 */}
        <details className={card}>
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-bold text-slate-700">学年ごとの金額をまとめて変える</summary>
          <p className="mb-3 mt-1 text-sm text-slate-500">ここを変えると、その学年の相手全員に反映されます（個別に金額を変えた相手はそのまま）。</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {GRADES.map((g) => (
              <NumberField key={g.id} label={g.label} unit="円" value={s.rules[g.id]} onChange={(v) => changeRule(g.id, v)} step={500} min={0} max={MAX_AMOUNT} decimals={0} />
            ))}
          </div>
          <button type="button" onClick={() => setS((prev) => ({ ...prev, rules: defaultRules() }))} className="mt-2 min-h-11 text-sm text-slate-500 underline hover:text-slate-700">
            目安の金額に戻す
          </button>
        </details>

        {/* 必要な枚数 */}
        <section className={`${card} space-y-4`} aria-label="用意するお札と硬貨">
          <h2 className="text-lg font-bold text-slate-800">用意するお札と硬貨</h2>
          <div className="grid grid-cols-3 gap-2">
            {BILLS.map((b) => (
              <div key={b} className={`rounded-xl border p-3 text-center ${r.prepare[b] ? 'border-teal-200 bg-teal-50' : 'border-slate-200 bg-slate-50'}`}>
                <div className="text-sm font-medium text-slate-600">{DENOMINATION_LABEL[b]}</div>
                <div className={`text-3xl font-extrabold tabular-nums ${r.prepare[b] ? 'text-teal-700' : 'text-slate-400'}`}>
                  {r.prepare[b]}
                  <span className="ml-0.5 text-sm font-bold">枚</span>
                </div>
              </div>
            ))}
          </div>
          {coins.length > 0 && (
            <p className="text-sm text-slate-700">
              硬貨：<b>{coins.map((c) => `${DENOMINATION_LABEL[c]} ${r.prepare[c]}枚`).join('、')}</b>
            </p>
          )}
          <Segmented label="お札の予備（急な来客や折り間違いに）" value={s.spare} options={SPARES} onChange={(spare) => setS((prev) => ({ ...prev, spare }))} cols={3} />
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
            用意する金額：<b>{yen(r.prepareTotal)}</b>
            {r.prepareTotal !== r.total && <span className="text-slate-500">（うち予備 {yen(r.prepareTotal - r.total)}）</span>}
          </p>

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <button type="button" onClick={handleCopy} disabled={!r.total} className="min-h-11 rounded-xl bg-teal-600 px-5 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-40">
              📋 両替メモをコピー
            </button>
            <button type="button" onClick={() => window.print()} disabled={!r.total} className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40">
              🖨 印刷・PDF保存
            </button>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={withLines} onChange={(e) => setWithLines(e.target.checked)} className="h-5 w-5 accent-teal-600" />
              コピーに渡す相手も入れる
            </label>
          </div>
          <button type="button" onClick={reset} className="min-h-11 text-sm text-slate-500 underline hover:text-slate-700">
            最初の状態に戻す
          </button>
        </section>
      </div>

      {/* 印刷用 */}
      <div className="print-exact hidden text-[11pt] print:block">
        <h2 className="text-[16pt] font-bold">お年玉 両替メモ・準備リスト</h2>
        <table className="mt-2 w-full border-collapse">
          <thead>
            <tr style={{ background: '#E6F4F1' }}>
              {[...BILLS, ...coins].map((d) => (
                <th key={d} className={cell}>
                  {DENOMINATION_LABEL[d]}
                </th>
              ))}
              <th className={cell}>用意する金額</th>
            </tr>
          </thead>
          <tbody>
            <tr className="text-center text-[14pt] font-bold">
              {[...BILLS, ...coins].map((d) => (
                <td key={d} className={cell}>
                  {r.prepare[d]}枚
                </td>
              ))}
              <td className={cell}>{yen(r.prepareTotal)}</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-1">
          新札 合計{r.billCount}枚
          {s.spare > 0 && `（予備を各${s.spare}枚含む）`}　渡す総額：{yen(r.total)}（{r.people}人）
        </p>
        <h3 className="mt-4 font-bold">ポチ袋の中身</h3>
        <table className="mt-1 w-full border-collapse text-[10pt]">
          <thead>
            <tr style={{ background: '#E6F4F1' }}>
              {['済', '渡す相手', '1人の金額', '人数', '1人分の中身'].map((h) => (
                <th key={h} className={cell}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.lines
              .filter((l) => l.subtotal > 0)
              .map((l) => (
                <tr key={l.id} className="break-inside-avoid">
                  <td className={`${cell} w-[10mm] text-center`}>□</td>
                  <td className={cell}>{l.label}</td>
                  <td className={`${cell} text-right`}>{yen(l.amount)}</td>
                  <td className={`${cell} text-right`}>{l.count}人</td>
                  <td className={cell}>{cashText(l.each)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <div className="print:hidden">
        <AdSlot slot="otoshidama-bottom" label="広告（ツール下部）" />
      </div>

      <ToolScreenshots toolId="otoshidama" />

      <section className="space-y-3 print:hidden" aria-label="関連ツール">
        <h2 className="text-lg font-bold text-slate-800">あわせて使える関連ツール</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {related.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>

      <ToolSupplement toolId="otoshidama" />

      <Guide />

      {toast && (
        <div role="status" className="fixed left-1/2 top-20 z-40 max-w-[90vw] -translate-x-1/2 rounded-full bg-slate-800 px-5 py-2.5 text-sm text-white shadow-lg print:hidden">
          {toast}
        </div>
      )}
    </div>
  )
}
