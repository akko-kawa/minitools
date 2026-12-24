import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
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
import {
  NAMING_OPTIONS,
  NO_ATTR,
  SAMPLE_ROSTER,
  attrBreakdown,
  findViolations,
  groupName,
  hasAttributes,
  makeGroups,
  parseRoster,
  pickRandom,
  resultText,
  sizesSummary,
  targetSizes,
  type Member,
  type PairRule,
} from './grouping'
import { groupCountOf, parseSettings, toSearchParams, type GroupSettings } from './state'

const TITLE = '班分けメーカー'
const SEO_TITLE = '班分けメーカー｜名簿からランダムにグループ分け'
const RELATED = ['venue-layout', 'timetable']
const MAX_PAIRS = 50

/** 属性ごとの色（最大8色をくり返し） */
const ATTR_COLORS = ['bg-sky-100 text-sky-800', 'bg-rose-100 text-rose-800', 'bg-amber-100 text-amber-800', 'bg-violet-100 text-violet-800', 'bg-emerald-100 text-emerald-800', 'bg-orange-100 text-orange-800', 'bg-cyan-100 text-cyan-800', 'bg-fuchsia-100 text-fuchsia-800']

interface Result {
  /** 実行時点の名簿（以後の名簿編集の影響を受けない） */
  members: Member[]
  groups: number[][]
  leaders: (number | null)[]
  uneven: boolean
}

export default function GroupMakerPage() {
  usePageMeta({
    title: SEO_TITLE,
    description:
      '名簿をコピペするだけで、班の数や1班の人数を指定してランダムに班分け。男女・部署などの属性を均等に配分、NGペア指定、手動入れ替え、リーダー選出、Excel・テキスト・印刷出力に対応。名簿はサーバーに送信されません。',
  })

  const [searchParams, setSearchParams] = useSearchParams()
  const [s, setS] = useState<GroupSettings>(() => parseSettings(searchParams))
  // ※ 名簿とペアは個人情報のため、URLにも端末にも保存しない（このページを閉じると消える）
  const [roster, setRoster] = useState('')
  const [pairs, setPairs] = useState<PairRule[]>([])
  const [pairDraft, setPairDraft] = useState<{ a: string; b: string; type: PairRule['type'] }>({ a: '', b: '', type: 'ng' })
  const [result, setResult] = useState<Result | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const resultRef = useRef<HTMLDivElement>(null)

  const patch = (p: Partial<GroupSettings>) => setS((prev) => ({ ...prev, ...p }))

  useEffect(() => {
    const t = window.setTimeout(() => setSearchParams(toSearchParams(s), { replace: true }), 400)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(''), 2200)
    return () => window.clearTimeout(t)
  }, [toast])

  // Esc で選択解除
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSelected(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const members = useMemo(() => parseRoster(roster), [roster])
  const breakdown = useMemo(() => attrBreakdown(members), [members])
  const uniqueNames = useMemo(() => [...new Set(members.map((m) => m.name))], [members])
  const k = groupCountOf(s, members.length)
  const sizes = targetSizes(members.length, k)
  const rosterChanged = result !== null && JSON.stringify(result.members) !== JSON.stringify(members)

  const shown = result
  const names = shown ? shown.groups.map((_, i) => groupName(i, s.naming)) : []
  const showAttr = shown ? hasAttributes(shown.members) : false
  const attrColor = useMemo(() => {
    const list = shown ? attrBreakdown(shown.members).map(([a]) => a) : []
    return (attr: string) => ATTR_COLORS[Math.max(0, list.indexOf(attr || NO_ATTR)) % ATTR_COLORS.length]
  }, [shown])
  const violations = useMemo(() => (shown ? findViolations(shown.members, shown.groups, pairs) : { ng: [], together: [] }), [shown, pairs])
  const ngNames = new Set(violations.ng.flat())

  const run = () => {
    if (!members.length || !k) return
    const res = makeGroups(members, k, { balance: s.balance, pairs })
    setResult({ members, groups: res.groups, leaders: res.groups.map(() => null), uneven: res.uneven })
    setSelected(null)
    // スマホでは結果までスクロール
    window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  /** メンバーをクリック：選択 → 別の班のメンバーをクリックで入れ替え */
  const onMemberClick = (id: number) => {
    if (!result) return
    if (selected === null || selected === id) return setSelected(selected === id ? null : id)
    const gA = result.groups.findIndex((g) => g.includes(selected))
    const gB = result.groups.findIndex((g) => g.includes(id))
    if (gA === gB) return setSelected(id)
    const groups = result.groups.map((g) => g.map((x) => (x === selected ? id : x === id ? selected : x)))
    // 入れ替えで班を出たリーダーは解除
    const leaders = result.leaders.map((l, gi) => (l !== null && !groups[gi].includes(l) ? null : l))
    setResult({ ...result, groups, leaders })
    setSelected(null)
    setToast(`${result.members[selected].name} さんと ${result.members[id].name} さんを入れ替えました`)
  }

  /** 選択中のメンバーを別の班へ移動 */
  const moveTo = (target: number) => {
    if (!result || selected === null) return
    const groups = result.groups.map((g, gi) => (gi === target ? [...g, selected] : g.filter((x) => x !== selected)))
    const leaders = result.leaders.map((l, gi) => (l !== null && !groups[gi].includes(l) ? null : l))
    setResult({ ...result, groups, leaders })
    setToast(`${result.members[selected].name} さんを${names[target]}へ移動しました`)
    setSelected(null)
  }

  const pickLeaders = () => result && setResult({ ...result, leaders: result.groups.map((g) => pickRandom(g) ?? null) })

  const addPair = () => {
    const { a, b, type } = pairDraft
    if (!a || !b || a === b || pairs.length >= MAX_PAIRS) return
    if (pairs.some((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a))) return setToast('そのペアは登録済みです')
    setPairs([...pairs, { a, b, type }])
    setPairDraft({ ...pairDraft, a: '', b: '' })
  }

  const handleCopy = async () => {
    if (!result) return
    const ok = await copyText(resultText(s.title, names, result.members, result.groups, result.leaders))
    setToast(ok ? '班分け結果をコピーしました' : 'コピーできませんでした')
  }

  const handleExcel = async () => {
    if (!result) return
    setBusy(true)
    try {
      const [mod, { buildGroupXlsx }] = await Promise.all([import('exceljs'), import('./excel')])
      const ExcelJS = ((mod as unknown as { default?: typeof mod }).default ?? mod) as typeof mod
      const buf = await buildGroupXlsx(ExcelJS, { title: s.title, names, members: result.members, groups: result.groups, leaders: result.leaders })
      downloadBlob(buf, `${(s.title.trim() || '班分け名簿').replace(/[\\/:*?"<>|\s]+/g, '_')}.xlsx`, XLSX_MIME)
      setToast('Excelファイルを保存しました')
    } catch (e) {
      console.error(e)
      setToast('Excelファイルの作成に失敗しました')
    } finally {
      setBusy(false)
    }
  }

  const btn = 'min-h-11 rounded-xl px-3 text-sm font-bold active:scale-[0.98] disabled:opacity-40'
  const label = 'mb-1 block text-sm font-medium text-slate-600'

  return (
    <div className="space-y-6">
      <header className="print:hidden">
        <h1 className="text-2xl font-bold leading-tight">{TITLE}</h1>
        <ToolDates toolId="group-maker" />
        <p className="mt-2 text-sm text-slate-500">
          名簿を貼り付けて、班の数か1班の人数を決めるだけ。男女や部署などの属性を均等に分けたり、NGペアを指定したりもできます。
        </p>
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          <span aria-hidden="true">🔒</span>
          <span>
            入力した名簿はお使いの端末のブラウザ内だけで処理され、<b>サーバーへの送信・保存は一切行いません</b>。設定URLにも名前は含まれません（ページを閉じると名簿は消えます）。
          </span>
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr] print:block">
        {/* 入力パネル */}
        <div className="space-y-4 print:hidden">
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <label className="block">
              <span className={label}>タイトル（任意）</span>
              <input
                type="text"
                value={s.title}
                maxLength={60}
                placeholder="例：〇〇研修 班分け名簿"
                onChange={(e) => patch({ title: e.target.value })}
                className="h-11 w-full rounded-lg border border-slate-200 px-3 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
            </label>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600">名簿（1行に1名）</span>
                <span className="flex gap-1.5">
                  <button type="button" onClick={() => setRoster(SAMPLE_ROSTER)} className="rounded-full border border-teal-300 px-3 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50">
                    サンプルを試す
                  </button>
                  <button
                    type="button"
                    onClick={() => roster && window.confirm('名簿をクリアしますか？') && (setRoster(''), setPairs([]))}
                    className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-500 hover:bg-slate-50"
                  >
                    クリア
                  </button>
                </span>
              </div>
              <textarea
                value={roster}
                onChange={(e) => setRoster(e.target.value)}
                rows={11}
                spellCheck={false}
                placeholder={'山田 太郎, 営業部\n佐藤 花子, 総務部\n鈴木 一郎\n…\n\n※ Excelの「氏名」「属性」の2列をそのまま貼り付けてもOK'}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-[15px] leading-relaxed outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
              <p className="text-xs text-slate-400">2列目（カンマ・タブ区切り）は属性（男/女、部署、学年など）として扱います。</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
                <span className="font-bold text-slate-700">登録 {members.length}名</span>
                {hasAttributes(members) &&
                  breakdown.map(([a, n]) => (
                    <span key={a} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                      {a} {n}
                    </span>
                  ))}
              </div>
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <fieldset>
              <legend className={label}>分け方</legend>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['count', '班の数で指定'],
                    ['size', '1班の人数で指定'],
                  ] as const
                ).map(([v, l]) => (
                  <label
                    key={v}
                    className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-medium ${
                      s.mode === v ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <input type="radio" name="split-mode" value={v} checked={s.mode === v} onChange={() => patch({ mode: v })} className="accent-teal-600" />
                    {l}
                  </label>
                ))}
              </div>
            </fieldset>
            {s.mode === 'count' ? (
              <NumberField label="班の数" unit="班" value={s.count} onChange={(v) => patch({ count: v })} step={1} decimals={0} min={1} max={200} />
            ) : (
              <NumberField label="1班あたりの人数" unit="人" value={s.size} onChange={(v) => patch({ size: v })} step={1} decimals={0} min={1} max={200} />
            )}
            <p className="-mt-2 text-xs text-slate-500">
              {members.length && k ? `→ ${members.length}名を ${k}班（${sizesSummary(sizes)}）に分けます` : '名簿を入力してください'}
            </p>
            <Segmented label="班名の形式" value={s.naming} options={NAMING_OPTIONS} onChange={(v) => patch({ naming: v })} cols={3} />
            <button
              type="button"
              aria-pressed={s.balance}
              onClick={() => patch({ balance: !s.balance })}
              className={`flex min-h-11 w-full items-center justify-between rounded-lg border px-3 text-left text-sm font-medium ${
                s.balance ? 'border-teal-600 bg-teal-50 text-teal-800' : 'border-slate-200 text-slate-600'
              }`}
            >
              <span>
                属性を各班に均等に配分する
                <span className="block text-xs font-normal text-slate-500">男女・部署などが偏らないように分けます</span>
              </span>
              <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${s.balance ? 'bg-teal-600' : 'bg-slate-300'}`}>
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${s.balance ? 'left-[22px]' : 'left-0.5'}`} />
              </span>
            </button>

            <details className="group rounded-xl border border-slate-200 bg-slate-50 open:bg-white">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-sm font-bold text-slate-700">
                オプション：ペアの指定{pairs.length ? `（${pairs.length}件）` : ''}
                <span className="text-slate-400 transition group-open:rotate-180">▾</span>
              </summary>
              <div className="space-y-3 border-t border-slate-200 p-3">
                <p className="text-xs text-slate-500">「同じ班にしたくない（NG）」「同じ班にしたい」2人を登録できます。満たせない場合は警告を出して最善の結果を表示します。</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['ng', 'together'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setPairDraft({ ...pairDraft, type: t })}
                      className={`min-h-10 rounded-lg border text-xs font-bold ${
                        pairDraft.type === t ? (t === 'ng' ? 'border-rose-400 bg-rose-50 text-rose-700' : 'border-teal-500 bg-teal-50 text-teal-700') : 'border-slate-200 text-slate-500'
                      }`}
                    >
                      {t === 'ng' ? '🚫 同じ班にしない' : '🤝 同じ班にする'}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
                  {(['a', 'b'] as const).map((key) => (
                    <select
                      key={key}
                      value={pairDraft[key]}
                      onChange={(e) => setPairDraft({ ...pairDraft, [key]: e.target.value })}
                      className="h-10 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-sm"
                      aria-label={key === 'a' ? '1人目' : '2人目'}
                    >
                      <option value="">{key === 'a' ? '1人目' : '2人目'}</option>
                      {uniqueNames.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  ))}
                  <button
                    type="button"
                    onClick={addPair}
                    disabled={!pairDraft.a || !pairDraft.b || pairDraft.a === pairDraft.b || pairs.length >= MAX_PAIRS}
                    className="h-10 rounded-lg bg-slate-700 px-3 text-sm font-bold text-white disabled:opacity-30"
                  >
                    追加
                  </button>
                </div>
                {!uniqueNames.length && <p className="text-xs text-amber-600">先に名簿を入力してください。</p>}
                {pairs.length > 0 && (
                  <ul className="space-y-1">
                    {pairs.map((p, i) => {
                      const missing = !uniqueNames.includes(p.a) || !uniqueNames.includes(p.b)
                      return (
                        <li key={`${p.a}-${p.b}-${i}`} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2 py-1.5 text-sm">
                          <span className={missing ? 'text-slate-400 line-through' : ''}>
                            {p.type === 'ng' ? '🚫' : '🤝'} {p.a} ・ {p.b}
                          </span>
                          <button type="button" onClick={() => setPairs(pairs.filter((_, j) => j !== i))} className="px-2 text-slate-400 hover:text-rose-600" aria-label="このペアを削除">
                            ✕
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </details>

            <button
              type="button"
              onClick={run}
              disabled={!members.length || !k}
              className="min-h-14 w-full rounded-xl bg-teal-600 text-base font-bold text-white shadow hover:bg-teal-700 active:scale-[0.99] disabled:opacity-40"
            >
              🎲 班分けを実行（シャッフル）
            </button>
          </section>
        </div>

        {/* 結果 */}
        <div ref={resultRef} className="min-w-0 scroll-mt-20 space-y-4">
          {!shown ? (
            <div className="flex min-h-60 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-400 print:hidden">
              <p className="text-4xl">👥</p>
              <p className="mt-3">名簿を入力して「班分けを実行」を押すと、ここに結果が表示されます。</p>
              <p className="mt-1">まずは「サンプルを試す」で動きを確認できます。</p>
            </div>
          ) : (
            <>
              <div className="space-y-2 print:hidden">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <button type="button" onClick={run} disabled={!members.length || !k} className={`${btn} bg-teal-600 text-white hover:bg-teal-700`}>
                    🎲 もう一度シャッフル
                  </button>
                  <button type="button" onClick={pickLeaders} className={`${btn} border border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100`}>
                    ★ リーダーを選ぶ
                  </button>
                  <button type="button" onClick={handleExcel} disabled={busy} className={`${btn} bg-[#1d6f42] text-white hover:brightness-110`}>
                    {busy ? '作成中…' : 'Excelで保存'}
                  </button>
                  <button type="button" onClick={handleCopy} className={`${btn} border border-teal-600 bg-white text-teal-700 hover:bg-teal-50`}>
                    テキストでコピー
                  </button>
                  <button type="button" onClick={() => window.print()} className={`${btn} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>
                    印刷する
                  </button>
                  {shown.leaders.some((l) => l !== null) && (
                    <button type="button" onClick={() => setResult({ ...shown, leaders: shown.leaders.map(() => null) })} className={`${btn} border border-slate-200 bg-white font-medium text-slate-500`}>
                      リーダーを解除
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {selected === null
                    ? '✋ 微調整：メンバーをクリックして選び、別の班のメンバーをクリックすると入れ替え、「ここへ移動」で移動できます。'
                    : `「${shown.members[selected].name}」を選択中：入れ替える相手をクリック、または移動先の「ここへ移動」を押してください（Escで解除）。`}
                </p>
                {rosterChanged && <p className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-800">ℹ 名簿が変更されています。反映するには「もう一度シャッフル」を押してください。</p>}
                {(violations.ng.length > 0 || violations.together.length > 0 || shown.uneven) && (
                  <ul className="space-y-1 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                    {violations.ng.length > 0 && <li>⚠ 同じ班にしたくないペアが同じ班にいます：{violations.ng.map(([a, b]) => `${a}・${b}`).join('、')}</li>}
                    {violations.together.length > 0 && <li>⚠ 同じ班にしたいペアが別の班です：{violations.together.map(([a, b]) => `${a}・${b}`).join('、')}</li>}
                    {shown.uneven && <li>⚠ 「同じ班にしたい」組の人数が班の定員を超えたため、班の人数が均等になっていません。</li>}
                    <li className="text-xs text-amber-700">条件をすべて満たす組み合わせが見つからなかったため、最も条件に近い結果を表示しています。手動で調整することもできます。</li>
                  </ul>
                )}
              </div>

              {/* 印刷・表示用の結果 */}
              <div className="print-exact space-y-3">
                <div className="hidden print:block">
                  <h2 className="text-[16pt] font-bold">{s.title.trim() || '班分け結果'}</h2>
                  <p className="text-[9pt] text-slate-600">
                    総人数：{shown.groups.reduce((a, g) => a + g.length, 0)}名　班数：{shown.groups.length}班{shown.leaders.some((l) => l !== null) ? '　★＝リーダー' : ''}
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 print:grid-cols-3 print:gap-2">
                  {shown.groups.map((g, gi) => {
                    const counts = attrBreakdown(g.map((id) => shown.members[id]))
                    const canMove = selected !== null && !g.includes(selected)
                    return (
                      <section key={gi} className="break-inside-avoid overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm print:rounded-md print:shadow-none">
                        <div className="flex items-center justify-between gap-2 bg-teal-50 px-3 py-2 print:py-1">
                          <h3 className="font-bold text-teal-900">
                            {names[gi]}
                            <span className="ml-1.5 text-sm font-medium text-teal-700">{g.length}名</span>
                          </h3>
                          {canMove && (
                            <button type="button" onClick={() => moveTo(gi)} className="rounded-full bg-teal-600 px-3 py-1 text-xs font-bold text-white print:hidden">
                              ここへ移動
                            </button>
                          )}
                        </div>
                        {showAttr && (
                          <div className="flex flex-wrap gap-1 border-b border-slate-100 px-3 py-1.5">
                            {counts.map(([a, n]) => (
                              <span key={a} className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${attrColor(a === NO_ATTR ? '' : a)}`}>
                                {a} {n}
                              </span>
                            ))}
                          </div>
                        )}
                        <ol className="divide-y divide-slate-100">
                          {g.map((id, i) => {
                            const m = shown.members[id]
                            const isLeader = shown.leaders[gi] === id
                            const isSel = selected === id
                            return (
                              <li key={id}>
                                <button
                                  type="button"
                                  onClick={() => onMemberClick(id)}
                                  aria-pressed={isSel}
                                  className={`flex min-h-10 w-full items-center gap-2 px-3 py-1.5 text-left text-[15px] print:min-h-0 print:py-0.5 print:text-[10pt] ${
                                    isSel ? 'bg-amber-100 ring-2 ring-inset ring-amber-400' : selected !== null ? 'hover:bg-teal-50' : 'hover:bg-slate-50'
                                  }`}
                                >
                                  <span className="w-5 shrink-0 text-right text-xs text-slate-400 tabular-nums">{i + 1}</span>
                                  <span className={`min-w-0 flex-1 truncate ${isLeader ? 'font-bold' : ''}`}>
                                    {isLeader && <span className="mr-0.5 text-amber-500">★</span>}
                                    {m.name}
                                    {ngNames.has(m.name) && <span className="ml-1 text-xs text-rose-600 print:hidden" title="同じ班にしたくないペアがいます">⚠</span>}
                                  </span>
                                  {m.attr && <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] ${attrColor(m.attr)}`}>{m.attr}</span>}
                                </button>
                              </li>
                            )
                          })}
                        </ol>
                      </section>
                    )
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="print:hidden">
        <AdSlot slot="group-maker-bottom" label="広告（ツール下部）" />
      </div>

      <ToolScreenshots toolId="group-maker" />

      <section className="space-y-3 print:hidden" aria-label="関連ツール">
        <h2 className="text-lg font-bold text-slate-800">あわせて使える関連ツール</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {tools
            .filter((x) => RELATED.includes(x.id))
            .map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
        </div>
      </section>

      <ToolSupplement toolId="group-maker" />

      <Guide />

      {toast && (
        <div role="status" className="fixed left-1/2 top-20 z-40 max-w-[90vw] -translate-x-1/2 rounded-full bg-slate-800 px-5 py-2.5 text-sm text-white shadow-lg print:hidden">
          {toast}
        </div>
      )}
    </div>
  )
}
