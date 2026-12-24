import { useCallback, useEffect, useMemo, useState } from 'react'
import AdSlot from '../../components/AdSlot'
import ToolCard from '../../components/ToolCard'
import NumberField from '../../components/ui/NumberField'
import Segmented from '../../components/ui/Segmented'
import { tools } from '../../data/tools'
import { usePageMeta } from '../../hooks/usePageMeta'
import { downloadBlob, XLSX_MIME } from '../../lib/download'
import { copyText } from '../../lib/exportSvgPng'
import Guide from './Guide'
import ToolDates from '../../components/ToolDates'
import ToolSupplement from '../../components/ToolSupplement'
import ToolScreenshots from '../../components/ToolScreenshots'
import ItemRow, { type RowAction } from './ItemRow'
import {
  LIMIT_PRESETS,
  MAX_BAGS,
  MAX_ITEMS,
  bagLabel,
  bagText,
  catOf,
  fmtG,
  fmtLimit,
  fmtW,
  groupByCat,
  itemGrams,
  itemLabel,
  itemQty,
  limitG,
  newBag,
  newId,
  newItem,
  sanitize,
  summarize,
  type Bag,
  type Item,
  type PackState,
} from './model'
import { QUICK_ITEMS, TEMPLATES, makeTemplateItems } from './templates'

const TITLE = '持ち物リスト＆重さ計算'
const SEO_TITLE = '持ち物リスト作成｜防災リュック・旅行の重さを自動計算'
const STORAGE_KEY = 'minitools:packing-weight:v1'
const RELATED = ['power-simulator']
/** テンプレート読み込みで「制限なし」から戻すときの標準の目標上限（kg） */
const DEFAULT_LIMIT_KG = '10'

function initialState(): PackState {
  const main = newBag({ name: 'メイン防災リュック', limitKg: '15', items: makeTemplateItems(TEMPLATES.find((t) => t.id === 'bousai') ?? TEMPLATES[0]) })
  const sub = newBag({ name: 'サブ・家族用', limitKg: '10' })
  return { bags: [main, sub], activeId: main.id }
}

function initial(): PackState {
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

const LEVEL = {
  ok: { bar: 'bg-emerald-500', text: 'text-emerald-700', panel: 'border-emerald-200 bg-emerald-50', label: '目安以内' },
  warn: { bar: 'bg-amber-400', text: 'text-amber-700', panel: 'border-amber-200 bg-amber-50', label: '上限に近い（80%超）' },
  over: { bar: 'bg-rose-500', text: 'text-rose-700', panel: 'border-rose-200 bg-rose-50', label: '上限オーバー' },
  none: { bar: 'bg-slate-400', text: 'text-slate-600', panel: 'border-slate-200 bg-white', label: '制限なし' },
} as const

const card = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm'
const h2 = 'text-sm font-bold text-slate-700'

export default function PackingWeightPage() {
  usePageMeta({
    title: SEO_TITLE,
    description:
      '防災リュック・旅行・キャンプの持ち物リストを作り、合計重量を自動計算。目標重量メーター、カテゴリ別の重さ、重いアイテムTOP5、必須だけにした場合の重さを表示。テンプレート、チェックリスト印刷、Excel、テキストコピーに対応。オフラインでも使えます。',
  })

  const [s, setS] = useState<PackState>(initial)
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<boolean | null>(null)
  const [tplMode, setTplMode] = useState<'replace' | 'append'>('replace')
  const [copyWeight, setCopyWeight] = useState(true)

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
    const id = window.setTimeout(() => setToast(''), 2200)
    return () => window.clearTimeout(id)
  }, [toast])

  const activeIndex = Math.max(0, s.bags.findIndex((b) => b.id === s.activeId))
  const bag = s.bags[activeIndex]
  const sum = useMemo(() => summarize(bag), [bag])
  const grandTotal = useMemo(() => s.bags.reduce((a, b) => a + b.items.reduce((x, it) => x + itemGrams(it), 0), 0), [s.bags])
  const lv = LEVEL[sum.level]
  const today = todayJa()

  const patchBag = useCallback((p: Partial<Bag> | ((b: Bag) => Partial<Bag>)) => {
    setS((prev) => ({
      ...prev,
      bags: prev.bags.map((b) => (b.id === prev.activeId ? { ...b, ...(typeof p === 'function' ? p(b) : p) } : b)),
    }))
  }, [])

  const onChange = useCallback((id: string, p: Partial<Item>) => patchBag((b) => ({ items: b.items.map((it) => (it.id === id ? { ...it, ...p } : it)) })), [patchBag])
  const onAction = useCallback(
    (i: number, action: RowAction) =>
      patchBag((b) => {
        const items = [...b.items]
        if (action === 'up' && i > 0) [items[i - 1], items[i]] = [items[i], items[i - 1]]
        else if (action === 'down' && i < items.length - 1) [items[i], items[i + 1]] = [items[i + 1], items[i]]
        else if (action === 'duplicate' && items.length < MAX_ITEMS) items.splice(i + 1, 0, { ...items[i], id: newId(), checked: false })
        else if (action === 'delete') items.splice(i, 1)
        return { items }
      }),
    [patchBag],
  )
  const addItems = (add: Item[]) => {
    const room = MAX_ITEMS - bag.items.length
    if (room <= 0) return setToast(`1つのバッグに登録できるのは${MAX_ITEMS}件までです`)
    patchBag((b) => ({ items: [...b.items, ...add.slice(0, room)] }))
  }

  const addBag = () => {
    if (s.bags.length >= MAX_BAGS) return
    const b = newBag({ name: `バッグ${s.bags.length + 1}` })
    setS((prev) => ({ bags: [...prev.bags, b], activeId: b.id }))
  }
  const deleteBag = () => {
    if (s.bags.length <= 1) return
    if (!window.confirm(`「${bagLabel(bag, activeIndex)}」と中の持ち物をすべて削除しますか？`)) return
    setS((prev) => {
      const bags = prev.bags.filter((b) => b.id !== prev.activeId)
      return { bags, activeId: bags[Math.max(0, activeIndex - 1)].id }
    })
  }

  const applyTemplate = (i: number) => {
    const t = TEMPLATES[i]
    const append = tplMode === 'append'
    // 車載・キャンプ → 「制限なし」に。それ以外は「制限なし」だった場合だけ標準の目安へ戻す
    // （追加モードでは既存の荷物があるため、上限を緩める方向だけ自動で切り替える）
    const nextLimit = t.unlimited ? '' : !append && limitG(bag) === null ? DEFAULT_LIMIT_KG : bag.limitKg
    const changed = nextLimit !== bag.limitKg
    const note = changed ? (nextLimit ? `（目標上限を${nextLimit}kgに設定）` : '（目標上限を「制限なし」に変更）') : ''
    if (append) {
      if (bag.items.length >= MAX_ITEMS) return setToast(`1つのバッグに登録できるのは${MAX_ITEMS}件までです`)
      patchBag((b) => ({ items: [...b.items, ...makeTemplateItems(t)].slice(0, MAX_ITEMS), limitKg: nextLimit }))
      setToast(`「${t.label}」を追加しました${note}`)
      return
    }
    if (bag.items.length && !window.confirm(`現在のリスト（${bag.items.length}件）を「${t.label}」で上書きしますか？`)) return
    patchBag({ items: makeTemplateItems(t), limitKg: nextLimit })
    setToast(`「${t.label}」を読み込みました${note}`)
  }
  const clearItems = () => {
    if (bag.items.length && !window.confirm('このバッグの持ち物をすべて消して、空の状態にしますか？')) return
    patchBag({ items: [] })
  }

  const handleExcel = async () => {
    setBusy(true)
    try {
      const [mod, { buildPackingXlsx }] = await Promise.all([import('exceljs'), import('./excel')])
      const ExcelJS = ((mod as unknown as { default?: typeof mod }).default ?? mod) as typeof mod
      downloadBlob(await buildPackingXlsx(ExcelJS, s.bags, today), '持ち物リスト_重さ計算.xlsx', XLSX_MIME)
      setToast('Excelファイルを保存しました（バッグごとにシート）')
    } catch (e) {
      console.error(e)
      setToast('Excelファイルの作成に失敗しました')
    } finally {
      setBusy(false)
    }
  }
  const handleCopy = async () => setToast((await copyText(bagText(bag, activeIndex, copyWeight))) ? 'テキストをコピーしました' : 'コピーできませんでした')

  const related = tools.filter((x) => RELATED.includes(x.id))
  const pct = sum.ratio === null ? 0 : Math.min(100, sum.ratio * 100)
  const limitIsPreset = LIMIT_PRESETS.some((p) => p.value === bag.limitKg)

  return (
    <div className="space-y-6 print:space-y-0">
      <header className="print:hidden">
        <h1 className="text-2xl font-bold leading-tight">{TITLE}</h1>
        <ToolDates toolId="packing-weight" />
        <p className="mt-2 text-sm text-slate-500">持ち物を入れるだけで合計重量を自動計算。重すぎないか、必須だけならどこまで軽くなるかがひと目でわかります。</p>
        <div className="mt-3 space-y-2 text-sm">
          <p className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sky-900">
            <span aria-hidden="true">📴</span>
            <span>
              一度開けば<b>オフラインでも動作</b>します（ホーム画面への追加がおすすめ）。<b>停電中や電波の届かない山・キャンプ場</b>でもリストを確認できます。
            </span>
          </p>
          <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-900">
            <span aria-hidden="true">🔒</span>
            <span>
              持ち物やメモはこの端末のブラウザ（localStorage）にだけ自動保存され、<b>サーバーへは一切送信しません</b>。リロードしても消えません。
              {saved === false && <b className="text-rose-700">（このブラウザでは保存できない設定のため、リロードすると消えます）</b>}
            </span>
          </p>
        </div>
      </header>

      <div className="space-y-4 print:hidden">
        {/* バッグのタブ */}
        <div>
          <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="バッグ">
            {s.bags.map((b, i) => {
              const active = b.id === bag.id
              const w = b.items.reduce((a, it) => a + itemGrams(it), 0)
              return (
                <button
                  key={b.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setS((prev) => ({ ...prev, activeId: b.id }))}
                  className={`min-h-12 shrink-0 rounded-xl border px-3 py-1.5 text-left text-sm leading-tight ${active ? 'border-teal-600 bg-teal-600 text-white shadow' : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'}`}
                >
                  <span className="block max-w-[10rem] truncate font-bold">🎒 {bagLabel(b, i)}</span>
                  <span className={`text-xs tabular-nums ${active ? 'text-teal-100' : 'text-slate-400'}`}>{fmtW(w)}</span>
                </button>
              )
            })}
            {s.bags.length < MAX_BAGS && (
              <button type="button" onClick={addBag} className="min-h-12 shrink-0 rounded-xl border-2 border-dashed border-teal-300 px-3 text-sm font-bold text-teal-700 hover:bg-teal-50">
                ＋ バッグ追加
              </button>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            全バッグの総合計（{s.bags.length}個）：<b className="tabular-nums text-slate-800">{fmtW(grandTotal)}</b>
            {grandTotal >= 1000 && <span className="text-slate-400">（{fmtG(grandTotal)}）</span>}
          </p>
        </div>

        {/* 重量メーター */}
        <section aria-label="重量メーター" className={`sticky top-14 z-20 rounded-2xl border p-4 shadow-md ${lv.panel}`}>
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <div>
              <div className="text-xs text-slate-500">{bagLabel(bag, activeIndex)} の合計重量</div>
              <div className={`text-3xl font-extrabold tabular-nums sm:text-4xl ${lv.text}`}>
                {(sum.total / 1000).toFixed(2)}
                <span className="ml-0.5 text-lg">kg</span>
                <span className="ml-2 text-sm font-medium text-slate-500">（{fmtG(sum.total)}）</span>
              </div>
            </div>
            <div className="text-right text-sm">
              <div className="text-slate-500">目標上限：{fmtLimit(bag)}</div>
              <div className={`font-bold ${lv.text}`}>
                {lv.label}
                {sum.ratio !== null && `（${Math.round(sum.ratio * 100)}%）`}
              </div>
            </div>
          </div>
          {sum.limit !== null && (
            <div className="relative mt-2 h-4 overflow-hidden rounded-full bg-white/80 ring-1 ring-slate-200" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label="目標上限に対する重さ">
              <div className={`h-full rounded-full transition-all ${lv.bar}`} style={{ width: `${pct}%` }} />
              <div className="absolute inset-y-0 left-[80%] w-px bg-slate-400/60" aria-hidden="true" />
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
            <span>
              ✅ 準備済み <b>{sum.packed}</b>/{sum.count}件（{sum.count ? Math.round((sum.packed / sum.count) * 100) : 0}%）
            </span>
            <span>
              「必須」だけなら <b>{fmtW(sum.mustOnly)}</b>
              {sum.total > sum.mustOnly && <span className="text-emerald-700">（−{fmtW(sum.total - sum.mustOnly)}）</span>}
            </span>
            {sum.limit !== null && sum.total > sum.limit && <span className="font-bold text-rose-700">あと {fmtW(sum.total - sum.limit)} 減らすと上限内</span>}
          </div>
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* バッグ設定 */}
          <section className={`${card} space-y-3`}>
            <h2 className={h2}>バッグの設定</h2>
            <div className="flex gap-2">
              <label className="block min-w-0 flex-1">
                <span className="mb-1 block text-sm font-medium text-slate-600">バッグ名</span>
                <input
                  value={bag.name}
                  maxLength={30}
                  onChange={(e) => patchBag({ name: e.target.value })}
                  placeholder="例：メイン防災リュック"
                  className="h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
              </label>
              <button type="button" onClick={deleteBag} disabled={s.bags.length <= 1} className="mt-6 h-11 shrink-0 rounded-lg border border-slate-200 px-3 text-sm text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30">
                バッグ削除
              </button>
            </div>
            <div>
              <p className="mb-1 text-sm font-medium text-slate-600">目標重量の上限目安</p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {LIMIT_PRESETS.map((p) => {
                  const active = bag.limitKg === p.value
                  return (
                    <button
                      key={p.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => patchBag({ limitKg: p.value })}
                      className={`min-h-11 rounded-lg border px-2 py-1.5 text-sm font-medium leading-tight ${active ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'}`}
                    >
                      {p.label}
                      <span className={`block text-[11px] font-normal ${active ? 'text-teal-100' : 'text-slate-400'}`}>{p.sub}</span>
                    </button>
                  )
                })}
              </div>
              <div className="mt-2">
                <NumberField label={`自由入力${limitIsPreset ? '' : '（設定中）'}`} unit="kg" value={bag.limitKg} onChange={(limitKg) => patchBag({ limitKg })} step={0.5} min={0} max={100} decimals={1} hint="空欄または0で「制限なし」" />
              </div>
            </div>
          </section>

          {/* テンプレート */}
          <section className={`${card} space-y-3`}>
            <h2 className={h2}>テンプレートから作る</h2>
            <Segmented
              label="読み込み方法"
              value={tplMode}
              onChange={setTplMode}
              options={[
                { value: 'replace', label: '今のリストに上書き' },
                { value: 'append', label: '今のリストに追加' },
              ]}
            />
            <div className="grid gap-1.5 sm:grid-cols-2">
              {TEMPLATES.map((t, i) => (
                <button key={t.id} type="button" onClick={() => applyTemplate(i)} className="min-h-11 rounded-lg border border-teal-200 bg-teal-50/50 px-3 text-left text-sm font-medium text-teal-800 hover:bg-teal-50">
                  {t.icon} {t.label}
                  <span className="ml-1 text-xs font-normal text-slate-400">{t.rows.length}品</span>
                </button>
              ))}
              <button type="button" onClick={clearItems} className="min-h-11 rounded-lg border border-slate-200 px-3 text-left text-sm text-slate-600 hover:bg-slate-50">
                🗑 クリア（空の状態から作成）
              </button>
            </div>
          </section>
        </div>

        {/* クイック追加 */}
        <section className={`${card} space-y-2`}>
          <h2 className={h2}>定番アイテムの重さ目安からワンタップで追加</h2>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_ITEMS.map(([cat, name, g]) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  addItems([newItem({ cat, name, grams: String(g) })])
                  setToast(`「${name}」を追加しました`)
                }}
                className="min-h-10 rounded-full border border-slate-200 bg-white px-3 text-sm text-slate-700 hover:bg-slate-50"
                style={{ borderLeft: `4px solid ${catOf(cat).color}` }}
              >
                {name} <span className="text-xs text-slate-400">{fmtW(g)}</span>
              </button>
            ))}
          </div>
        </section>

        {/* 持ち物リスト */}
        <section className="space-y-2" aria-label="持ち物リスト">
          <h2 className="text-lg font-bold text-slate-800">
            持ち物リスト<span className="ml-2 text-sm font-normal text-slate-500">{sum.count}件</span>
          </h2>
          {bag.items.map((it, i) => (
            <ItemRow key={it.id} item={it} index={i} count={bag.items.length} onChange={onChange} onAction={onAction} />
          ))}
          {!bag.items.length && <p className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-6 text-center text-sm text-slate-400">持ち物がありません。テンプレートや定番アイテムから追加してください。</p>}
          <button
            type="button"
            onClick={() => addItems([newItem()])}
            disabled={bag.items.length >= MAX_ITEMS}
            className="min-h-12 w-full rounded-2xl border-2 border-dashed border-teal-300 text-sm font-bold text-teal-700 hover:bg-teal-50 disabled:opacity-40"
          >
            ＋ 行を追加
          </button>
        </section>

        {/* 出力 */}
        <section className={`${card} space-y-2`}>
          <h2 className={h2}>印刷・保存・共有</h2>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => window.print()} className="min-h-11 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white hover:brightness-110">
              🖨 A4チェックリストを印刷・PDF保存
            </button>
            <button type="button" onClick={handleExcel} disabled={busy} className="min-h-11 rounded-xl bg-[#1d6f42] px-4 text-sm font-bold text-white hover:brightness-110 disabled:opacity-40">
              {busy ? '作成中…' : 'Excel (.xlsx) で保存'}
            </button>
            <button type="button" onClick={handleCopy} className="min-h-11 rounded-xl border border-teal-600 bg-white px-4 text-sm font-bold text-teal-700 hover:bg-teal-50">
              テキストでコピー（LINE・メモ用）
            </button>
            <div className="flex rounded-lg bg-slate-100 p-1 text-xs" role="group" aria-label="コピーの内容">
              {[true, false].map((v) => (
                <button key={String(v)} type="button" aria-pressed={copyWeight === v} onClick={() => setCopyWeight(v)} className={`min-h-9 rounded-md px-2.5 font-medium ${copyWeight === v ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}`}>
                  {v ? '重量付き' : 'チェックリストのみ'}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-slate-400">印刷・コピーは表示中のバッグ、Excelは全バッグ（バッグごとに1シート）を出力します。</p>
        </section>

        {/* 分析 */}
        <div className="grid gap-4 md:grid-cols-2">
          <section className={`${card} space-y-2`}>
            <h2 className={h2}>カテゴリ別の重さと構成比</h2>
            <ul className="space-y-2">
              {sum.cats.map((c) => (
                <li key={c.id}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span>
                      {c.icon} {c.label}
                      <span className="ml-1 text-xs text-slate-400">{c.count}品</span>
                    </span>
                    <span className="tabular-nums">
                      <b>{fmtW(c.grams)}</b>
                      <span className="ml-1.5 inline-block w-11 text-right text-xs text-slate-500">{Math.round(c.share * 100)}%</span>
                    </span>
                  </div>
                  <div className="mt-0.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full" style={{ width: `${c.share * 100}%`, background: c.color }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className={`${card} space-y-3`}>
            <h2 className={h2}>減量シミュレーション</h2>
            <div>
              <p className="text-xs font-bold text-slate-500">重いアイテム TOP5</p>
              <ol className="mt-1 space-y-1">
                {sum.top.map((it, i) => (
                  <li key={it.id} className="flex items-center gap-2 text-sm">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {itemLabel(it)}
                      {itemQty(it) !== 1 && <span className="text-slate-400"> ×{itemQty(it)}</span>}
                      {!it.must && <span className="ml-1 rounded bg-slate-100 px-1 text-[11px] text-slate-500">あると便利</span>}
                    </span>
                    <span className="shrink-0 font-bold tabular-nums">{fmtW(itemGrams(it))}</span>
                    <span className="w-10 shrink-0 text-right text-xs text-slate-400">{sum.total ? Math.round((itemGrams(it) / sum.total) * 100) : 0}%</span>
                  </li>
                ))}
                {!sum.top.length && <li className="text-sm text-slate-400">まだ持ち物がありません</li>}
              </ol>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3 text-sm">
              <div className="text-xs font-bold text-emerald-800">「あると便利」を外して「必須」だけにした場合</div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <span className="text-2xl font-extrabold tabular-nums text-emerald-900">{fmtW(sum.mustOnly)}</span>
                <span className="text-emerald-800">（今より −{fmtW(sum.total - sum.mustOnly)}）</span>
              </div>
              {sum.limit !== null && (
                <div className={`mt-1 text-xs font-bold ${sum.mustOnly > sum.limit ? 'text-rose-700' : 'text-emerald-700'}`}>
                  目標上限 {fmtLimit(bag)} に対して {Math.round((sum.mustOnly / sum.limit) * 100)}%{sum.mustOnly > sum.limit ? '：必須だけでも超えています。水・食料の分担などを検討しましょう' : ''}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* 印刷用チェックリスト */}
      <div className="print-exact hidden text-[10pt] print:block">
        <h2 className="text-[16pt] font-bold">{bagLabel(bag, activeIndex)}　持ち物チェックリスト</h2>
        <p className="mt-0.5">
          合計重量：<b>{(sum.total / 1000).toFixed(2)}kg</b>　目標上限：{fmtLimit(bag)}
          {sum.ratio !== null && `（${Math.round(sum.ratio * 100)}%）`}　必須のみ：{fmtW(sum.mustOnly)}　{sum.count}品　作成日：{today}
        </p>
        <table className="mt-2 w-full border-collapse text-[9.5pt]">
          <thead>
            <tr style={{ background: '#D9E1F2' }}>
              {['✓', '品名', '数量', '重さ', '区分', '備考・期限'].map((h) => (
                <th key={h} className="border border-slate-500 px-1.5 py-0.5 text-center">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          {groupByCat(bag.items).map((g) => {
            const sub = sum.cats.find((c) => c.id === g.cat.id)!
            return (
              <tbody key={g.cat.id} className="break-inside-avoid">
                <tr style={{ background: `#${g.cat.bg}` }}>
                  <td colSpan={6} className="border border-slate-500 px-1.5 py-0.5 font-bold">
                    {g.cat.label}（{g.items.length}品・{fmtW(sub.grams)}）
                  </td>
                </tr>
                {g.items.map((it) => (
                  <tr key={it.id}>
                    <td className="w-[8mm] border border-slate-500 text-center text-[13pt] leading-none">□</td>
                    <td className={`border border-slate-500 px-1.5 py-0.5 ${it.must ? 'font-bold' : ''}`}>{itemLabel(it)}</td>
                    <td className="w-[12mm] border border-slate-500 px-1 py-0.5 text-center">{itemQty(it)}</td>
                    <td className="w-[18mm] whitespace-nowrap border border-slate-500 px-1 py-0.5 text-right">{fmtW(itemGrams(it))}</td>
                    <td className="w-[18mm] whitespace-nowrap border border-slate-500 px-1 py-0.5 text-center text-[8.5pt]">{it.must ? '必須' : 'あると便利'}</td>
                    <td className="border border-slate-500 px-1.5 py-0.5 text-[8.5pt]">{it.note}</td>
                  </tr>
                ))}
              </tbody>
            )
          })}
        </table>
        <p className="mt-1.5 text-[8pt]">※食料・水・電池・薬の期限は半年に一度確認しましょう。（みんなのミニツール集で作成）</p>
      </div>

      <div className="print:hidden">
        <AdSlot slot="packing-weight-bottom" label="広告（ツール下部）" />
      </div>

      <ToolScreenshots toolId="packing-weight" />

      <section className="space-y-3 print:hidden" aria-label="関連ツール">
        <h2 className="text-lg font-bold text-slate-800">あわせて使える関連ツール</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {related.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>

      <ToolSupplement toolId="packing-weight" />

      <Guide />

      {toast && (
        <div role="status" className="fixed left-1/2 top-20 z-40 max-w-[90vw] -translate-x-1/2 rounded-full bg-slate-800 px-5 py-2.5 text-sm text-white shadow-lg print:hidden">
          {toast}
        </div>
      )}
    </div>
  )
}
