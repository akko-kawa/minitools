import { useCallback, useEffect, useMemo, useState } from 'react'
import AdSlot from '../../components/AdSlot'
import ToolCard from '../../components/ToolCard'
import NumberField from '../../components/ui/NumberField'
import { tools } from '../../data/tools'
import { usePageMeta } from '../../hooks/usePageMeta'
import { downloadBlob, XLSX_MIME } from '../../lib/download'
import { copyText } from '../../lib/exportSvgPng'
import Guide from './Guide'
import ToolDates from '../../components/ToolDates'
import ToolSupplement from '../../components/ToolSupplement'
import ToolScreenshots from '../../components/ToolScreenshots'
import {
  MAX_EVENTS,
  MAX_EXPENSES,
  MAX_MEMBERS,
  ROUNDINGS,
  amountOf,
  catOf,
  eventLabel,
  expenseLabel,
  lineText,
  newEvent,
  newExpense,
  newId,
  newMember,
  payerOf,
  roundingOf,
  sanitize,
  settle,
  signedYen,
  targetText,
  yen,
  type Expense,
  type Member,
  type TripEvent,
  type TripState,
} from './model'
import { PRESETS } from './presets'
import { ExpenseRow, MemberRow, type RowAction } from './Rows'

const TITLE = '旅行の割り勘・立替精算'
const SEO_TITLE = '旅行の割り勘・立替精算｜最小回数の送金で精算'
const STORAGE_KEY = 'minitools:trip-split:v1'
const RELATED = ['packing-weight', 'power-simulator']

function initialState(): TripState {
  const ev = { ...PRESETS[1].make(), id: newId() }
  return { events: [ev], activeId: ev.id }
}

function initial(): TripState {
  try {
    const saved = sanitize(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null'))
    if (saved) return saved
  } catch {
    /* 保存データが壊れている・使えない場合は初期値 */
  }
  return initialState()
}

function todayJa(): string {
  const d = new Date()
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}

const card = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm'
const h2 = 'text-sm font-bold text-slate-700'

export default function TripSplitPage() {
  usePageMeta({
    title: SEO_TITLE,
    description:
      '旅行・遠征・キャンプ・オフ会の立替を、最小回数の送金で精算できる割り勘計算ツール。傾斜割り勘、特定メンバーだけの立替、10円・100円単位の端数処理に対応。1人なら推し活遠征の予算管理に。LINE用テキスト・Excel精算書・印刷対応、オフラインでも使えます。',
  })

  const [s, setS] = useState<TripState>(initial)
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<boolean | null>(null)
  const [withDetails, setWithDetails] = useState(true)

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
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

  const activeIndex = Math.max(0, s.events.findIndex((e) => e.id === s.activeId))
  const ev = s.events[activeIndex]
  const r = useMemo(() => settle(ev), [ev])
  const today = todayJa()

  const patchEvent = useCallback((p: Partial<TripEvent> | ((e: TripEvent) => Partial<TripEvent>)) => {
    setS((prev) => ({ ...prev, events: prev.events.map((e) => (e.id === prev.activeId ? { ...e, ...(typeof p === 'function' ? p(e) : p) } : e)) }))
  }, [])

  // イベント操作
  const addEvent = () => {
    if (s.events.length >= MAX_EVENTS) return
    const e = newEvent({ name: `イベント${s.events.length + 1}` })
    setS((prev) => ({ events: [...prev.events, e], activeId: e.id }))
  }
  const duplicateEvent = () => {
    if (s.events.length >= MAX_EVENTS) return setToast(`イベントは${MAX_EVENTS}つまでです`)
    const copy: TripEvent = { ...structuredClone(ev), id: newId(), name: `${eventLabel(ev, activeIndex)}（コピー）`.slice(0, 40), settled: [] }
    setS((prev) => ({ events: [...prev.events, copy], activeId: copy.id }))
    setToast('イベントを複製しました')
  }
  const deleteEvent = () => {
    if (s.events.length <= 1) return
    if (!window.confirm(`「${eventLabel(ev, activeIndex)}」を削除しますか？`)) return
    setS((prev) => {
      const events = prev.events.filter((e) => e.id !== prev.activeId)
      return { events, activeId: events[Math.max(0, activeIndex - 1)].id }
    })
  }
  const applyPreset = (i: number) => {
    const p = PRESETS[i]
    if (ev.expenses.length && !window.confirm(`現在のイベントの内容を「${p.label}」のサンプルで上書きしますか？`)) return
    patchEvent(p.make())
    setToast(`「${p.label}」を読み込みました`)
  }
  const clearEvent = () => {
    if ((ev.expenses.length || ev.members.length > 1) && !window.confirm('メンバーと支出をすべて消して、空の状態にしますか？（イベント名は残ります）')) return
    patchEvent({ budget: '', members: [newMember({ name: '自分' })], expenses: [], settled: [], rounding: '1' })
  }

  // メンバー操作
  const changeMember = useCallback((id: string, p: Partial<Member>) => patchEvent((e) => ({ members: e.members.map((m) => (m.id === id ? { ...m, ...p } : m)) })), [patchEvent])
  const deleteMember = useCallback(
    (id: string) => {
      const paidCount = ev.expenses.filter((x) => payerOf(ev, x)?.id === id).length
      const name = r.labels.get(id)
      if (paidCount && !window.confirm(`${name}さんが立て替えた支出が${paidCount}件あります。削除すると、その支出の立替者は先頭のメンバーに変わります。削除しますか？`)) return
      patchEvent((e) => {
        const members = e.members.filter((m) => m.id !== id)
        return {
          members,
          expenses: e.expenses.map((x) => ({ ...x, payerId: x.payerId === id ? (members[0]?.id ?? '') : x.payerId, targets: x.targets.filter((t) => t !== id) })),
        }
      })
    },
    [ev, r.labels, patchEvent],
  )
  const addMember = () => patchEvent((e) => (e.members.length >= MAX_MEMBERS ? {} : { members: [...e.members, newMember()] }))

  // 支出操作
  const changeExpense = useCallback((id: string, p: Partial<Expense>) => patchEvent((e) => ({ expenses: e.expenses.map((x) => (x.id === id ? { ...x, ...p } : x)) })), [patchEvent])
  const expenseAction = useCallback(
    (i: number, action: RowAction) =>
      patchEvent((e) => {
        const xs = [...e.expenses]
        if (action === 'up' && i > 0) [xs[i - 1], xs[i]] = [xs[i], xs[i - 1]]
        else if (action === 'down' && i < xs.length - 1) [xs[i], xs[i + 1]] = [xs[i + 1], xs[i]]
        else if (action === 'duplicate' && xs.length < MAX_EXPENSES) xs.splice(i + 1, 0, { ...xs[i], id: newId(), targets: [...xs[i].targets] })
        else if (action === 'delete') xs.splice(i, 1)
        return { expenses: xs }
      }),
    [patchEvent],
  )
  const addExpense = () => patchEvent((e) => (e.expenses.length >= MAX_EXPENSES ? {} : { expenses: [...e.expenses, newExpense({ payerId: e.members[0]?.id ?? '' })] }))

  const toggleSettled = (key: string) => patchEvent((e) => ({ settled: e.settled.includes(key) ? e.settled.filter((k) => k !== key) : [...e.settled, key] }))

  const handleExcel = async () => {
    setBusy(true)
    try {
      const [mod, { buildTripXlsx }] = await Promise.all([import('exceljs'), import('./excel')])
      const ExcelJS = ((mod as unknown as { default?: typeof mod }).default ?? mod) as typeof mod
      const file = `${eventLabel(ev, activeIndex).replace(/[\\/:*?"<>|\s]+/g, '_')}_精算書.xlsx`
      downloadBlob(await buildTripXlsx(ExcelJS, ev, activeIndex, today), file, XLSX_MIME)
      setToast('Excel精算書を保存しました')
    } catch (e) {
      console.error(e)
      setToast('Excelファイルの作成に失敗しました')
    } finally {
      setBusy(false)
    }
  }
  const handleCopy = async () => setToast((await copyText(lineText(ev, activeIndex, withDetails))) ? 'LINE用テキストをコピーしました' : 'コピーできませんでした')

  const related = tools.filter((x) => RELATED.includes(x.id))
  const level = r.ratio === null ? 'none' : r.ratio > 1 ? 'over' : r.ratio > 0.8 ? 'warn' : 'ok'
  const gauge = {
    ok: { bar: 'bg-emerald-500', text: 'text-emerald-700', panel: 'border-emerald-200 bg-emerald-50' },
    warn: { bar: 'bg-amber-400', text: 'text-amber-700', panel: 'border-amber-200 bg-amber-50' },
    over: { bar: 'bg-rose-500', text: 'text-rose-700', panel: 'border-rose-200 bg-rose-50' },
    none: { bar: 'bg-slate-400', text: 'text-slate-800', panel: 'border-slate-200 bg-white' },
  }[level]
  const doneCount = r.transfers.filter((t) => ev.settled.includes(t.key)).length
  const rounding = roundingOf(ev.rounding)

  const CategoryBars = ({ big }: { big?: boolean }) => (
    <ul className="space-y-2">
      {r.cats.map((c) => (
        <li key={c.id}>
          <div className={`flex items-baseline justify-between ${big ? 'text-base' : 'text-sm'}`}>
            <span>
              {c.icon} {c.label}
              <span className="ml-1 text-xs text-slate-400">{c.count}件</span>
            </span>
            <span className="tabular-nums">
              <b>{yen(c.total)}</b>
              <span className="ml-1.5 inline-block w-11 text-right text-xs text-slate-500">{Math.round(c.share * 100)}%</span>
            </span>
          </div>
          <div className={`mt-0.5 overflow-hidden rounded-full bg-slate-100 ${big ? 'h-3' : 'h-2'}`}>
            <div className="h-full rounded-full" style={{ width: `${c.share * 100}%`, background: c.color }} />
          </div>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="space-y-6 print:space-y-0">
      <header className="print:hidden">
        <h1 className="text-2xl font-bold leading-tight">{TITLE}</h1>
        <ToolDates toolId="trip-split" />
        <p className="mt-2 text-sm text-slate-500">
          誰がいくら立て替えたかを入れるだけで、全員の貸し借りを<b>最小回数の送金</b>で精算。1人で使えば推し活遠征・一人旅の予算管理になります。
        </p>
        <div className="mt-3 space-y-2 text-sm">
          <p className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sky-900">
            <span aria-hidden="true">📴</span>
            <span>
              一度開けば<b>オフラインでも動作</b>します（ホーム画面への追加がおすすめ）。<b>ライブ会場やキャンプ場など電波が弱い場所</b>でも入力・精算できます。
            </span>
          </p>
          <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-900">
            <span aria-hidden="true">🔒</span>
            <span>
              メンバー名や金額はこの端末のブラウザ（localStorage）にだけ自動保存され、<b>サーバーへは一切送信しません</b>。リロードしても消えません。
              {saved === false && <b className="text-rose-700">（このブラウザでは保存できない設定のため、リロードすると消えます）</b>}
            </span>
          </p>
        </div>
      </header>

      <div className="space-y-4 print:hidden">
        {/* イベントのタブ */}
        <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="イベント">
          {s.events.map((e, i) => {
            const active = e.id === ev.id
            const total = e.expenses.reduce((a, x) => a + amountOf(x), 0)
            return (
              <button
                key={e.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setS((prev) => ({ ...prev, activeId: e.id }))}
                className={`min-h-12 shrink-0 rounded-xl border px-3 py-1.5 text-left text-sm leading-tight ${active ? 'border-teal-600 bg-teal-600 text-white shadow' : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'}`}
              >
                <span className="block max-w-[11rem] truncate font-bold">{eventLabel(e, i)}</span>
                <span className={`text-xs tabular-nums ${active ? 'text-teal-100' : 'text-slate-400'}`}>
                  {yen(total)}・{e.members.length}人
                </span>
              </button>
            )
          })}
          {s.events.length < MAX_EVENTS && (
            <button type="button" onClick={addEvent} className="min-h-12 shrink-0 rounded-xl border-2 border-dashed border-teal-300 px-3 text-sm font-bold text-teal-700 hover:bg-teal-50">
              ＋ イベント追加
            </button>
          )}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* イベント設定 */}
          <section className={`${card} space-y-3`}>
            <h2 className={h2}>イベントの設定</h2>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-600">イベント名</span>
              <input
                value={ev.name}
                maxLength={40}
                onChange={(e) => patchEvent({ name: e.target.value })}
                placeholder="例：夏の箱根温泉旅行"
                className="h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={duplicateEvent} disabled={s.events.length >= MAX_EVENTS} className="min-h-11 flex-1 rounded-lg border border-slate-200 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-30">
                📄 複製
              </button>
              <button type="button" onClick={deleteEvent} disabled={s.events.length <= 1} className="min-h-11 flex-1 rounded-lg border border-slate-200 text-sm text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30">
                🗑 このイベントを削除
              </button>
            </div>
            <NumberField label="目標予算（イベント全体）" unit="円" value={ev.budget} onChange={(budget) => patchEvent({ budget })} step={1000} min={0} max={1_000_000_000} decimals={0} hint="空欄または0で予算なし" />
          </section>

          {/* プリセット */}
          <section className={`${card} space-y-2`}>
            <h2 className={h2}>サンプルから作る（ワンタップで読み込み）</h2>
            <div className="grid gap-1.5">
              {PRESETS.map((p, i) => (
                <button key={p.id} type="button" onClick={() => applyPreset(i)} className="min-h-11 rounded-lg border border-teal-200 bg-teal-50/50 px-3 text-left text-sm font-medium text-teal-800 hover:bg-teal-50">
                  {p.icon} {p.label}
                </button>
              ))}
              <button type="button" onClick={clearEvent} className="min-h-11 rounded-lg border border-slate-200 px-3 text-left text-sm text-slate-600 hover:bg-slate-50">
                🗑 クリア（空の状態から作成）
              </button>
            </div>
          </section>
        </div>

        {/* メンバー */}
        <section className={`${card} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={h2}>参加メンバー（{ev.members.length}人）</h2>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${r.personal ? 'bg-pink-100 text-pink-800' : 'bg-teal-100 text-teal-800'}`}>
              {r.personal ? '👤 個人予算管理モード（推し活遠征・一人旅向け）' : '👥 グループ予算＆立替精算モード'}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {ev.members.map((m, i) => (
              <MemberRow key={m.id} member={m} index={i} label={r.labels.get(m.id)!} canDelete={ev.members.length > 1} showWeight={!r.personal} onChange={changeMember} onDelete={deleteMember} />
            ))}
          </div>
          <button type="button" onClick={addMember} disabled={ev.members.length >= MAX_MEMBERS} className="min-h-11 w-full rounded-xl border-2 border-dashed border-teal-300 text-sm font-bold text-teal-700 hover:bg-teal-50 disabled:opacity-40">
            ＋ メンバーを追加{r.personal ? '（2人以上で立替精算モードになります）' : ''}
          </button>
          {!r.personal && <p className="text-xs text-slate-400">負担比率：1.0＝標準。1.5なら標準の1.5倍、0なら負担なし（招待）。支出ごとに「負担する人」で対象を絞ることもできます。</p>}
        </section>

        {/* 予算ゲージ */}
        <section aria-label="予算ゲージ" className={`sticky top-14 z-20 rounded-2xl border p-4 shadow-md ${gauge.panel}`}>
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <div>
              <div className="text-xs text-slate-500">支出合計（{ev.expenses.length}件）</div>
              <div className={`text-3xl font-extrabold tabular-nums sm:text-4xl ${gauge.text}`}>{yen(r.total)}</div>
            </div>
            <div className="text-right text-sm">
              {r.budget !== null ? (
                <>
                  <div className="text-slate-500">予算 {yen(r.budget)}</div>
                  <div className={`text-lg font-bold ${gauge.text}`}>{r.remaining! >= 0 ? `残り ${yen(r.remaining!)}` : `${yen(-r.remaining!)} オーバー`}</div>
                </>
              ) : (
                <div className="text-slate-400">予算は未設定</div>
              )}
              {!r.personal && <div className="text-xs text-slate-500">1人あたり平均 {yen(r.total / Math.max(1, ev.members.length))}</div>}
            </div>
          </div>
          {r.budget !== null && (
            <div className="mt-2 h-4 overflow-hidden rounded-full bg-white/80 ring-1 ring-slate-200" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100, (r.ratio ?? 0) * 100))} aria-label="予算の使用率">
              <div className={`h-full rounded-full transition-all ${gauge.bar}`} style={{ width: `${Math.min(100, (r.ratio ?? 0) * 100)}%` }} />
            </div>
          )}
        </section>

        {/* 支出リスト */}
        <section className="space-y-2" aria-label="支出リスト">
          <h2 className="text-lg font-bold text-slate-800">
            {r.personal ? '支出リスト' : '立替・支出リスト'}
            <span className="ml-2 text-sm font-normal text-slate-500">{ev.expenses.length}件</span>
          </h2>
          {ev.expenses.map((x, i) => (
            <ExpenseRow key={x.id} expense={x} index={i} count={ev.expenses.length} members={ev.members} labels={r.labels} personal={r.personal} onChange={changeExpense} onAction={expenseAction} />
          ))}
          {!ev.expenses.length && <p className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-6 text-center text-sm text-slate-400">支出がありません。「支出を追加」かサンプルから始めてください。</p>}
          <button type="button" onClick={addExpense} disabled={ev.expenses.length >= MAX_EXPENSES} className="min-h-12 w-full rounded-2xl border-2 border-dashed border-teal-300 text-sm font-bold text-teal-700 hover:bg-teal-50 disabled:opacity-40">
            ＋ 支出を追加
          </button>
        </section>

        {/* 出力 */}
        <section className={`${card} space-y-2`}>
          <h2 className={h2}>共有・保存・印刷</h2>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleCopy} className="min-h-11 rounded-xl bg-[#06C755] px-4 text-sm font-bold text-white hover:brightness-110">
              LINE用テキストをコピー
            </button>
            <div className="flex rounded-lg bg-slate-100 p-1 text-xs" role="group" aria-label="明細を含めるか">
              {[true, false].map((v) => (
                <button key={String(v)} type="button" aria-pressed={withDetails === v} onClick={() => setWithDetails(v)} className={`min-h-9 rounded-md px-2.5 font-medium ${withDetails === v ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}`}>
                  {v ? '明細を含む' : '明細を含まない'}
                </button>
              ))}
            </div>
            <button type="button" onClick={handleExcel} disabled={busy} className="min-h-11 rounded-xl bg-[#1d6f42] px-4 text-sm font-bold text-white hover:brightness-110 disabled:opacity-40">
              {busy ? '作成中…' : 'Excel精算書 (.xlsx)'}
            </button>
            <button type="button" onClick={() => window.print()} className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50">
              🖨 A4で印刷・PDF保存
            </button>
          </div>
        </section>

        {/* 結果 */}
        {r.personal ? (
          <section className="rounded-2xl border border-pink-200 bg-pink-50 p-4 sm:p-5" aria-label="予算まとめ">
            <h2 className="text-lg font-bold text-pink-900">👤 予算まとめ（個人予算管理モード）</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {[
                ['支出合計', yen(r.total), 'text-slate-900'],
                ['目標予算', r.budget !== null ? yen(r.budget) : '未設定', 'text-slate-900'],
                [r.remaining !== null && r.remaining < 0 ? '予算オーバー' : '残り予算', r.remaining === null ? '—' : yen(Math.abs(r.remaining)), r.remaining !== null && r.remaining < 0 ? 'text-rose-700' : 'text-emerald-700'],
              ].map(([k, v, cls]) => (
                <div key={k} className="rounded-xl bg-white p-3 text-center">
                  <div className="text-xs text-slate-500">{k}</div>
                  <div className={`mt-1 text-2xl font-extrabold tabular-nums sm:text-3xl ${cls}`}>{v}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl bg-white p-4">
              <h3 className="mb-2 text-sm font-bold text-slate-700">カテゴリ別内訳</h3>
              <CategoryBars big />
            </div>
          </section>
        ) : (
          <section className="space-y-4" aria-label="精算結果">
            <div className={`${card} space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-800">💸 精算リスト（最小 {r.transfers.length} 回の送金）</h2>
                {r.transfers.length > 0 && (
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                    精算完了 {doneCount}/{r.transfers.length}
                  </span>
                )}
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-slate-500">端数処理（現金・PayPay精算向け）</p>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="端数処理">
                  {ROUNDINGS.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      aria-pressed={ev.rounding === o.value}
                      onClick={() => patchEvent({ rounding: o.value })}
                      className={`min-h-10 rounded-lg border px-2.5 text-xs font-medium ${ev.rounding === o.value ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-teal-400'}`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
              {r.transfers.length === 0 ? (
                <p className="rounded-xl bg-emerald-50 p-4 text-center font-bold text-emerald-800">精算の必要はありません 🎉</p>
              ) : (
                <ul className="grid gap-2 md:grid-cols-2">
                  {r.transfers.map((t, i) => {
                    const done = ev.settled.includes(t.key)
                    return (
                      <li key={`${t.key}-${i}`} className={`rounded-2xl border-2 p-3 ${done ? 'border-emerald-200 bg-emerald-50/60' : 'border-teal-200 bg-white'}`}>
                        <div className={`flex flex-wrap items-center gap-x-2 text-lg font-bold ${done ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                          <span>{t.from}</span>
                          <span className="text-teal-600">→</span>
                          <span>{t.to}</span>
                        </div>
                        <div className="mt-1 flex items-end justify-between gap-2">
                          <div>
                            <div className={`text-3xl font-extrabold tabular-nums ${done ? 'text-slate-400' : 'text-teal-700'}`}>{yen(t.amount)}</div>
                            {rounding.unit > 1 && Math.round(t.exact) !== t.amount && <div className="text-xs text-slate-500">ぴったりなら {yen(t.exact)}</div>}
                          </div>
                          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600">
                            <input type="checkbox" checked={done} onChange={() => toggleSettled(t.key)} className="h-5 w-5 accent-emerald-600" />
                            精算完了
                          </label>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
              {(r.adjust !== 0 || r.dropped > 0) && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  {r.adjust !== 0 && (
                    <>
                      端数処理による調整額：送金の合計がぴったり精算より <b>{signedYen(r.adjust)}</b>
                      {r.adjust > 0 ? '（受け取る人が少し多くもらいます）' : '（受け取る人が少し少なくなります）'}。
                    </>
                  )}
                  {r.dropped > 0 && `端数処理で0円になった送金${r.dropped}件は省略しています。`}
                </p>
              )}
              {r.payerOnly > 0 && <p className="text-xs text-rose-700">※負担する人が選ばれていない支出が{r.payerOnly}件あり、立替者の自己負担として計算しています。</p>}
            </div>

            <div className={`${card} overflow-x-auto`}>
              <h2 className={`${h2} mb-2`}>メンバー別の収支</h2>
              <table className="w-full min-w-[30rem] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 text-left font-medium">メンバー</th>
                    <th className="py-2 text-right font-medium">比率</th>
                    <th className="py-2 text-right font-medium">本来の負担額</th>
                    <th className="py-2 text-right font-medium">立て替えた額</th>
                    <th className="py-2 text-right font-medium">差額</th>
                  </tr>
                </thead>
                <tbody>
                  {r.balances.map((b) => (
                    <tr key={b.id} className="border-b border-slate-100">
                      <td className="py-2 font-bold">{b.label}</td>
                      <td className="py-2 text-right tabular-nums text-slate-500">{b.weight}</td>
                      <td className="py-2 text-right tabular-nums">{yen(b.owed)}</td>
                      <td className="py-2 text-right tabular-nums">{yen(b.paid)}</td>
                      <td className={`py-2 text-right font-bold tabular-nums ${b.diff > 0 ? 'text-emerald-700' : b.diff < 0 ? 'text-rose-700' : 'text-slate-500'}`}>
                        {signedYen(b.diff)}
                        <span className="ml-1 text-[11px] font-normal">{b.diff > 0 ? '受け取り' : b.diff < 0 ? '支払い' : ''}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-slate-400">差額＝立て替えた額 − 本来の負担額。1円未満の端数は合計が支出合計と一致するように自動で配分しています。</p>
            </div>
          </section>
        )}

        {!r.personal && (
          <section className={`${card} space-y-2`}>
            <h2 className={h2}>カテゴリ別の小計と構成比</h2>
            <CategoryBars />
          </section>
        )}
      </div>

      {/* 印刷用 */}
      <div className="print-exact hidden text-[10pt] print:block">
        <h2 className="text-[16pt] font-bold">
          {eventLabel(ev, activeIndex)}　{r.personal ? '予算まとめ' : '精算書'}
        </h2>
        <p className="mt-0.5">
          支出合計：<b>{yen(r.total)}</b>
          {r.budget !== null && `　予算：${yen(r.budget)}（${r.remaining! >= 0 ? `残り ${yen(r.remaining!)}` : `${yen(-r.remaining!)} オーバー`}）`}
          {!r.personal && `　${ev.members.length}人　端数処理：${rounding.label}`}　作成日：{today}
        </p>

        {!r.personal && (
          <>
            <h3 className="mt-3 font-bold">精算リスト（最小 {r.transfers.length} 回）</h3>
            <table className="mt-1 w-full border-collapse">
              <tbody>
                {r.transfers.map((t, i) => (
                  <tr key={`${t.key}-${i}`}>
                    <td className="w-[8mm] border border-slate-500 text-center text-[13pt] leading-none">{ev.settled.includes(t.key) ? '☑' : '□'}</td>
                    <td className="border border-slate-500 px-2 py-1 text-[12pt] font-bold">
                      {t.from} → {t.to}
                    </td>
                    <td className="w-[35mm] border border-slate-500 px-2 py-1 text-right text-[12pt] font-bold">{yen(t.amount)}</td>
                  </tr>
                ))}
                {!r.transfers.length && (
                  <tr>
                    <td className="border border-slate-500 px-2 py-1">精算の必要はありません</td>
                  </tr>
                )}
              </tbody>
            </table>
            {r.adjust !== 0 && <p className="text-[8.5pt]">※端数調整 {signedYen(r.adjust)}（ぴったり精算との差）</p>}

            <h3 className="mt-3 font-bold">メンバー別の収支</h3>
            <table className="mt-1 w-full border-collapse text-[9.5pt]">
              <thead>
                <tr style={{ background: '#D9E1F2' }}>
                  {['メンバー', '比率', '本来の負担額', '立て替えた額', '差額'].map((h) => (
                    <th key={h} className="border border-slate-500 px-1.5 py-0.5">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {r.balances.map((b) => (
                  <tr key={b.id}>
                    <td className="border border-slate-500 px-1.5 py-0.5">{b.label}</td>
                    <td className="border border-slate-500 px-1.5 py-0.5 text-right">{b.weight}</td>
                    <td className="border border-slate-500 px-1.5 py-0.5 text-right">{yen(b.owed)}</td>
                    <td className="border border-slate-500 px-1.5 py-0.5 text-right">{yen(b.paid)}</td>
                    <td className="border border-slate-500 px-1.5 py-0.5 text-right font-bold">{signedYen(b.diff)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {r.personal && (
          <table className="mt-2 w-full border-collapse text-[9.5pt]">
            <tbody>
              {r.cats.map((c) => (
                <tr key={c.id}>
                  <td className="border border-slate-500 px-1.5 py-0.5">{c.label}</td>
                  <td className="border border-slate-500 px-1.5 py-0.5 text-right">{yen(c.total)}</td>
                  <td className="w-[20mm] border border-slate-500 px-1.5 py-0.5 text-right">{Math.round(c.share * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <h3 className="mt-3 font-bold">支出明細</h3>
        <table className="mt-1 w-full border-collapse text-[9pt]">
          <thead>
            <tr style={{ background: '#D9E1F2' }}>
              {['No', '項目名', 'カテゴリ', '金額', ...(r.personal ? [] : ['立替', '負担する人']), 'メモ'].map((h) => (
                <th key={h} className="border border-slate-500 px-1 py-0.5">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ev.expenses.map((x, i) => (
              <tr key={x.id} className="break-inside-avoid">
                <td className="border border-slate-500 px-1 py-0.5 text-center">{i + 1}</td>
                <td className="border border-slate-500 px-1 py-0.5">{expenseLabel(x)}</td>
                <td className="whitespace-nowrap border border-slate-500 px-1 py-0.5" style={{ background: `#${catOf(x.cat).bg}` }}>
                  {catOf(x.cat).label}
                </td>
                <td className="whitespace-nowrap border border-slate-500 px-1 py-0.5 text-right">{yen(amountOf(x))}</td>
                {!r.personal && (
                  <>
                    <td className="whitespace-nowrap border border-slate-500 px-1 py-0.5">{r.labels.get(payerOf(ev, x)?.id ?? '')}</td>
                    <td className="border border-slate-500 px-1 py-0.5">{targetText(ev, x, r.labels)}</td>
                  </>
                )}
                <td className="border border-slate-500 px-1 py-0.5">{x.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="print:hidden">
        <AdSlot slot="trip-split-bottom" label="広告（ツール下部）" />
      </div>

      <ToolScreenshots toolId="trip-split" />

      <section className="space-y-3 print:hidden" aria-label="関連ツール">
        <h2 className="text-lg font-bold text-slate-800">あわせて使える関連ツール</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {related.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>

      <ToolSupplement toolId="trip-split" />

      <Guide />

      {toast && (
        <div role="status" className="fixed left-1/2 top-20 z-40 max-w-[90vw] -translate-x-1/2 rounded-full bg-slate-800 px-5 py-2.5 text-sm text-white shadow-lg print:hidden">
          {toast}
        </div>
      )}
    </div>
  )
}
