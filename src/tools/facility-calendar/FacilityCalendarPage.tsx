import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import AdSlot from '../../components/AdSlot'
import ToolCard from '../../components/ToolCard'
import ToolDates from '../../components/ToolDates'
import ToolSupplement from '../../components/ToolSupplement'
import ToolScreenshots from '../../components/ToolScreenshots'
import Segmented from '../../components/ui/Segmented'
import { tools } from '../../data/tools'
import { usePageMeta } from '../../hooks/usePageMeta'
import { downloadBlob, XLSX_MIME } from '../../lib/download'
import { copyText } from '../../lib/exportSvgPng'
import { WEEKDAYS_JA, makeISO } from '../../lib/isoDate'
import { HOLIDAY_DATA_RANGE, isOutOfHolidayRange } from '../../lib/jpHolidays'
import {
  ALL_WEEKS,
  AUTHOR_LABELS,
  BG_COLORS,
  COUNT_PRESETS,
  DEFAULT_FACILITY_LABEL,
  DEFAULT_ROOM_LABEL,
  DEFAULT_TITLE,
  MAX_MONTHS,
  MAX_SLOTS,
  REST_TEXTS,
  REST_TYPES,
  TEXT_COLORS,
  countRest,
  defaultSettings,
  holidayRuleActive,
  monthsOf,
  toggleDay,
  periodLabel,
  titleOf,
  type DayType,
  type OnHoliday,
  type RestStyle,
  type RestType,
  type Settings,
  type WeeklyRule,
} from './calc'
import Guide from './Guide'
import SheetPreview from './SheetPreview'
import { loadSaved, parseSettings, saveLocal, toSearchParams } from './state'

const TITLE = '休館日カレンダー作成'
const SEO_TITLE = '休館日カレンダー作成｜施設利用状況表を午前・午後・夜間つきでExcel出力（1か月1シート）'
const RELATED = ['work-calendar', 'timetable', 'venue-layout']
const YEARS = Array.from({ length: HOLIDAY_DATA_RANGE.to - 2020 + 1 }, (_, i) => 2020 + i)
const KIND: Record<RestType, string> = { closed: '休館日', off: '休日', other: 'その他の休み' }

const input =
  'h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100'
const subBtn = 'min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-40'

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-sm font-bold text-slate-700">{title}</h2>
      {children}
    </section>
  )
}

/** 開け閉めできる設定。閉じていても今の設定がわかるように value を出す */
function Fold({ title, value, children }: { title: string; value: string; children: ReactNode }) {
  return (
    <details name="facility-calendar-options" className="group border-t border-slate-200 first:border-t-0">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-slate-700">{title}</span>
          <span className="block truncate text-xs text-slate-500">{value}</span>
        </span>
        <span aria-hidden="true" className="text-xs text-slate-400 transition-transform group-open:rotate-180">
          ▼
        </span>
      </summary>
      <div className="space-y-4 px-4 pb-4 pt-1">{children}</div>
    </details>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-sm font-medium text-slate-600">{label}</span>
      {children}
    </label>
  )
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-slate-700">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 shrink-0 accent-teal-600" />
      <span>{children}</span>
    </label>
  )
}

function Swatches({
  label,
  colors,
  value,
  onChange,
  letter,
}: {
  label: string
  colors: { value: string; name: string }[]
  value: string
  onChange: (v: string) => void
  letter?: boolean
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`grid gap-1 ${letter ? 'grid-cols-4' : 'grid-cols-8'}`}>
      {colors.map((c) => (
        <button
          key={c.value}
          type="button"
          role="radio"
          aria-checked={value === c.value}
          aria-label={c.name}
          title={c.name}
          onClick={() => onChange(c.value)}
          className={`h-11 rounded-md border text-sm font-bold ${value === c.value ? 'border-teal-600 ring-2 ring-teal-500' : 'border-slate-300'}`}
          style={letter ? { color: c.value } : { background: c.value }}
        >
          {letter ? c.name : ''}
        </button>
      ))}
    </div>
  )
}

/** 選んだ曜日の詳細（毎週／第1〜第5と、休みの種類） */
function WeekdayDetail({ w, rule, names, onChange }: { w: number; rule: WeeklyRule; names: Record<RestType, string>; onChange: (r: WeeklyRule) => void }) {
  const every = rule.weeks.length === ALL_WEEKS.length
  const toggle = (n: number) => {
    // 「毎週」の状態で第nを押したら、その週だけの指定に切り替える
    const weeks = every ? [n] : ALL_WEEKS.filter((k) => (k === n ? !rule.weeks.includes(k) : rule.weeks.includes(k)))
    if (weeks.length) onChange({ ...rule, weeks })
  }
  const btn = (active: boolean) =>
    `h-11 rounded-md border text-sm ${active ? 'border-teal-600 bg-teal-50 font-bold text-teal-800' : 'border-slate-200 bg-white text-slate-600 hover:border-teal-400'}`
  return (
    <div role="group" aria-label={`${WEEKDAYS_JA[w]}曜日の定休`} className="rounded-lg bg-slate-50 p-2">
      <div className="mb-1 flex items-center justify-between gap-2 text-sm">
        <b className="text-slate-700">{WEEKDAYS_JA[w]}曜日</b>
        <label className="flex items-center gap-1 text-xs text-slate-500">
          表示
          <select value={rule.type} onChange={(e) => onChange({ ...rule, type: e.target.value as RestType })} className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-700">
            {REST_TYPES.map((t) => (
              <option key={t} value={t}>
                {names[t]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-[3.5rem_repeat(5,1fr)] gap-1">
        <button type="button" aria-pressed={every} onClick={() => onChange({ ...rule, weeks: [...ALL_WEEKS] })} className={btn(every)}>
          毎週
        </button>
        {ALL_WEEKS.map((n) => (
          <button key={n} type="button" aria-pressed={!every && rule.weeks.includes(n)} onClick={() => toggle(n)} className={btn(!every && rule.weeks.includes(n))}>
            第{n}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function FacilityCalendarPage() {
  usePageMeta({
    title: SEO_TITLE,
    description:
      '施設利用状況表・月間予定表を、午前・午後・夜間などの時間帯枠つきで作成。定休日・祝日・年末年始の休館日を自動で入れ、祝日と重なったときの振替にも対応。最大24か月分を1か月1シートのExcelで出力し、A4縦・横1枚で印刷できます。',
  })

  const [searchParams, setSearchParams] = useSearchParams()
  const [s, setS] = useState<Settings>(() => {
    const saved = loadSaved()
    if (searchParams.has('y')) {
      const fromUrl = parseSettings(searchParams)
      // 施設名はURLに入れていないので、端末に保存した分で補う
      const local = saved ? parseSettings(new URLSearchParams(saved)) : null
      return local ? { ...fromUrl, facility: local.facility, room: local.room } : fromUrl
    }
    return saved ? parseSettings(new URLSearchParams(saved)) : defaultSettings()
  })
  const [view, setView] = useState(0)
  const [brush, setBrush] = useState<RestType>('closed')
  const [styleTab, setStyleTab] = useState<RestType>('closed')
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)

  const patch = (p: Partial<Settings>) => setS((prev) => ({ ...prev, ...p }))
  const patchStyle = (t: RestType, p: Partial<RestStyle>) =>
    setS((prev) => ({ ...prev, styles: { ...prev.styles, [t]: { ...prev.styles[t], ...p } } }))

  // 設定をURLと端末内に保存（Safari の replaceState 回数制限を避けるため少し遅延）
  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearchParams(toSearchParams(s, true), { replace: true })
      saveLocal(toSearchParams(s, false).toString())
    }, 400)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(''), 2200)
    return () => window.clearTimeout(t)
  }, [toast])

  const months = useMemo(() => monthsOf(s), [s])
  const viewIndex = Math.min(view, months.length - 1)
  const [vy, vm] = months[viewIndex]
  const counts = useMemo(() => countRest(s, vy, vm), [s, vy, vm])
  const overrideCount = Object.keys(s.overrides).length
  const outOfRange = months.some(([y, m]) => isOutOfHolidayRange(makeISO(y, m, 1)))

  const handleExcel = async () => {
    setBusy(true)
    try {
      // exceljs は大きいので押したときだけ読み込む
      const [mod, { buildFacilityCalendarXlsx }] = await Promise.all([import('exceljs'), import('./excel')])
      const ExcelJS = ((mod as unknown as { default?: typeof mod }).default ?? mod) as typeof mod
      const buf = await buildFacilityCalendarXlsx(ExcelJS, s)
      const name = [titleOf(s), s.facility.trim(), s.room.trim(), periodLabel(s)].filter(Boolean).join('_')
      downloadBlob(buf, `${name.replace(/[\\/:*?"<>|\s]+/g, '_')}.xlsx`, XLSX_MIME)
      setToast('Excelファイルを保存しました')
    } catch (e) {
      console.error(e)
      setToast('Excelファイルの作成に失敗しました')
    } finally {
      setBusy(false)
    }
  }

  const handleShare = async () => {
    const url = `${window.location.origin}${window.location.pathname}?${toSearchParams(s, true).toString()}`
    setToast((await copyText(url)) ? '設定URLをコピーしました' : 'コピーできませんでした')
  }

  /** 休みの種類の呼び名（表に出る文字。空欄なら種類名） */
  const names = Object.fromEntries(REST_TYPES.map((t) => [t, s.styles[t].text.trim() || KIND[t]])) as Record<RestType, string>
  const setWeekly = (w: number, r: WeeklyRule) => patch({ weekly: s.weekly.map((v, i) => (i === w ? r : v)) })

  return (
    <div className="space-y-6 print:space-y-0">
      {/* このページだけ、選んだ向きのA4で印刷する */}
      <style>{`@media print { @page { size: A4 ${s.orientation}; margin: 10mm; } }`}</style>

      <header className="print:hidden">
        <h1 className="text-2xl font-bold leading-tight">{TITLE}</h1>
        <ToolDates toolId="facility-calendar" />
        <p className="mt-2 text-sm text-slate-500">
          午前・午後・夜間などの時間帯枠がある施設利用状況表（月間予定表）を作ります。定休日・祝日・年末年始の休館日が自動で入り、最大24か月分を1か月1シートのExcelで保存できます。
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr] print:hidden">
        <div className="min-w-0 space-y-4">
          <Panel title="1. 期間と名前">
            <div>
              <span className="mb-1 block text-sm font-medium text-slate-600">いつから</span>
              <div className="grid grid-cols-2 gap-2">
                <select aria-label="開始の年" value={s.year} onChange={(e) => patch({ year: Number(e.target.value) })} className={`${input} px-1`}>
                  {(YEARS.includes(s.year) ? YEARS : [s.year, ...YEARS]).map((y) => (
                    <option key={y} value={y}>
                      {y}年
                    </option>
                  ))}
                </select>
                <select aria-label="開始の月" value={s.month} onChange={(e) => patch({ month: Number(e.target.value) })} className={`${input} px-1`}>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>
                      {m}月
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Field label="いつまで">
              <select value={s.count} onChange={(e) => patch({ count: Number(e.target.value) })} className={input}>
                {Array.from({ length: MAX_MONTHS }, (_, i) => {
                  const n = s.year * 12 + s.month - 1 + i
                  return (
                    <option key={i} value={i + 1}>
                      {Math.floor(n / 12)}年{(n % 12) + 1}月（{i + 1}か月分）
                    </option>
                  )
                })}
              </select>
            </Field>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="期間のプリセット">
              {COUNT_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={s.count === n}
                  onClick={() => patch({ count: n })}
                  className={`min-h-11 rounded-lg border px-2 text-sm font-medium ${s.count === n ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'}`}
                >
                  {n === 12 ? '1年間' : `${n}か月`}
                </button>
              ))}
            </div>
            <Field label={`${s.facilityLabel.trim() || DEFAULT_FACILITY_LABEL}（任意）`}>
              <input type="text" value={s.facility} maxLength={40} placeholder="例：〇〇センター・〇〇教室" onChange={(e) => patch({ facility: e.target.value })} className={input} />
            </Field>
            <Field label={`${s.roomLabel.trim() || DEFAULT_ROOM_LABEL}（任意）`}>
              <input type="text" value={s.room} maxLength={40} placeholder="例：ホール・第1会議室" onChange={(e) => patch({ room: e.target.value })} className={input} />
            </Field>
          </Panel>

          <Panel title="2. 休館日">
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-600">定休日の曜日</p>
              <div className="grid grid-cols-7 gap-1">
                {s.weekly.map((r, w) => {
                  const on = r.weeks.length > 0
                  return (
                    <button
                      key={w}
                      type="button"
                      aria-pressed={on}
                      aria-label={`${WEEKDAYS_JA[w]}曜日`}
                      onClick={() => setWeekly(w, { ...r, weeks: on ? [] : [...ALL_WEEKS] })}
                      className={`h-11 rounded-lg border text-sm font-bold ${on ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'}`}
                    >
                      {WEEKDAYS_JA[w]}
                    </button>
                  )
                })}
              </div>
              {s.weekly.map((r, w) => r.weeks.length > 0 && <WeekdayDetail key={w} w={w} rule={r} names={names} onChange={(x) => setWeekly(w, x)} />)}
            </div>
            <Field label="祝日">
              <select value={s.holiday} onChange={(e) => patch({ holiday: e.target.value as DayType })} className={input}>
                <option value="open">開館する</option>
                {REST_TYPES.map((t) => (
                  <option key={t} value={t}>
                    休みにする（「{names[t]}」と表示）
                  </option>
                ))}
              </select>
            </Field>
            {holidayRuleActive(s) && s.weekly.some((r) => r.weeks.length > 0) && (
              <Field label="定休日が祝日と重なったら">
                <select value={s.onHoliday} onChange={(e) => patch({ onHoliday: e.target.value as OnHoliday })} className={input}>
                  <option value="shift">開館して、次の平日を休む</option>
                  <option value="close">そのまま休む</option>
                  <option value="open">開館する（振替なし）</option>
                </select>
              </Field>
            )}
            <div>
              <Check checked={s.newYear} onChange={(v) => patch({ newYear: v })}>
                年末年始を休館日にする
              </Check>
              {s.newYear && (
                <div className="flex items-center gap-1 text-sm text-slate-600">
                  <select aria-label="年末年始の開始日" value={s.nyFrom} onChange={(e) => patch({ nyFrom: Number(e.target.value) })} className={`${input} px-1`}>
                    {[25, 26, 27, 28, 29, 30, 31].map((d) => (
                      <option key={d} value={d}>
                        12月{d}日
                      </option>
                    ))}
                  </select>
                  <span className="shrink-0">から</span>
                  <select aria-label="年末年始の終了日" value={s.nyTo} onChange={(e) => patch({ nyTo: Number(e.target.value) })} className={`${input} px-1`}>
                    {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                      <option key={d} value={d}>
                        1月{d}日
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </Panel>

          <section aria-label="こまかい設定" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <Fold title="時間帯の枠" value={s.slots.filter((x) => x.trim()).join('・') || '枠の名前なし'}>
            <div className="space-y-2">
              {s.slots.map((x, i) => (
                <div key={i} className="flex gap-1.5">
                  <input
                    type="text"
                    value={x}
                    maxLength={10}
                    aria-label={`区分${i + 1}`}
                    onChange={(e) => patch({ slots: s.slots.map((v, k) => (k === i ? e.target.value : v)) })}
                    className={input}
                  />
                  <button
                    type="button"
                    aria-label={`区分${i + 1}を上へ`}
                    disabled={i === 0}
                    onClick={() => patch({ slots: s.slots.map((v, k) => (k === i - 1 ? s.slots[i] : k === i ? s.slots[i - 1] : v)) })}
                    className={`${subBtn} w-11 shrink-0 px-0`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`区分${i + 1}を削除`}
                    disabled={s.slots.length === 1}
                    onClick={() => patch({ slots: s.slots.filter((_, k) => k !== i) })}
                    className={`${subBtn} shrink-0`}
                  >
                    削除
                  </button>
                </div>
              ))}
              <button type="button" disabled={s.slots.length >= MAX_SLOTS} onClick={() => patch({ slots: [...s.slots, ''] })} className={`${subBtn} w-full`}>
                ＋ 区分を追加（{MAX_SLOTS}つまで）
              </button>
            </div>
            </Fold>
            <Fold title="休みの文字と色" value={REST_TYPES.map((t) => names[t]).join('・')}>
              <div role="radiogroup" aria-label="変更する休みの種類" className="grid grid-cols-3 gap-1.5">
                {REST_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={styleTab === t}
                    aria-label={KIND[t]}
                    onClick={() => setStyleTab(t)}
                    className={`h-11 truncate rounded-lg border px-1 text-sm font-bold ${styleTab === t ? 'border-teal-600 ring-2 ring-teal-500' : 'border-slate-300'}`}
                    style={{ background: s.styles[t].bg, color: s.styles[t].color }}
                  >
                    {names[t]}
                  </button>
                ))}
              </div>
              <Field label={`${KIND[styleTab]}の文字`}>
                <input
                  type="text"
                  value={s.styles[styleTab].text}
                  maxLength={10}
                  placeholder="空欄なら色だけ"
                  onChange={(e) => patchStyle(styleTab, { text: e.target.value })}
                  className={input}
                />
              </Field>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="文字の候補">
                {REST_TEXTS.map((x) => (
                  <button
                    key={x}
                    type="button"
                    aria-pressed={s.styles[styleTab].text === x}
                    onClick={() => patchStyle(styleTab, { text: x })}
                    className={`min-h-11 rounded-lg border px-2 text-sm ${s.styles[styleTab].text === x ? 'border-teal-600 bg-teal-50 font-bold text-teal-800' : 'border-slate-200 bg-white text-slate-600 hover:border-teal-400'}`}
                  >
                    {x}
                  </button>
                ))}
              </div>
              <div>
                <p className="mb-1 text-sm font-medium text-slate-600">背景の色</p>
                <Swatches label={`${KIND[styleTab]}の背景色`} colors={BG_COLORS} value={s.styles[styleTab].bg} onChange={(v) => patchStyle(styleTab, { bg: v })} />
              </div>
              <div>
                <p className="mb-1 text-sm font-medium text-slate-600">文字の色</p>
                <Swatches label={`${KIND[styleTab]}の文字色`} colors={TEXT_COLORS} value={s.styles[styleTab].color} onChange={(v) => patchStyle(styleTab, { color: v })} letter />
              </div>
            <Segmented
              label="文字の入れ方"
              value={s.textMode}
              options={[
                { value: 'each', label: '区分ごとに入れる' },
                { value: 'merge', label: '1日に1つ大きく' },
              ]}
              onChange={(v) => patch({ textMode: v })}
            />
            </Fold>
            <Fold title="タイトルと見出し" value={[titleOf(s), s.author.trim() && `${s.authorLabel}あり`, s.showDate && '出力日あり'].filter(Boolean).join('・')}>
            <Field label="タイトル">
              <input type="text" value={s.title} maxLength={40} placeholder={DEFAULT_TITLE} onChange={(e) => patch({ title: e.target.value })} className={input} />
            </Field>
            <div>
              <span className="mb-1 block text-sm font-medium text-slate-600">見出しの言葉</span>
              <div className="grid grid-cols-2 gap-2">
                <input type="text" aria-label="1つ目の見出しの言葉" value={s.facilityLabel} maxLength={10} placeholder={DEFAULT_FACILITY_LABEL} onChange={(e) => patch({ facilityLabel: e.target.value })} className={input} />
                <input type="text" aria-label="2つ目の見出しの言葉" value={s.roomLabel} maxLength={10} placeholder={DEFAULT_ROOM_LABEL} onChange={(e) => patch({ roomLabel: e.target.value })} className={input} />
              </div>
              <p className="mt-1 text-xs text-slate-500">例：「施設名」を「店舗名」「教室名」、「場所」を「部屋」「会場」に。</p>
            </div>
            <div>
              <span className="mb-1 block text-sm font-medium text-slate-600">右上の担当者欄（任意・名前は保存されません）</span>
              <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-2">
                <select
                  aria-label="担当者欄の見出し"
                  value={s.authorLabel}
                  onChange={(e) => patch({ authorLabel: e.target.value })}
                  className={`${input} px-1`}
                >
                  {AUTHOR_LABELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  aria-label="担当者の名前"
                  value={s.author}
                  maxLength={30}
                  autoComplete="off"
                  placeholder="空欄なら出しません"
                  onChange={(e) => patch({ author: e.target.value })}
                  className={input}
                />
              </div>
            </div>
            <Check checked={s.showDate} onChange={(v) => patch({ showDate: v })}>
              右上に出力日を入れる
            </Check>
            </Fold>
            <Fold
              title="用紙とカレンダーの形"
              value={[`A4${s.orientation === 'portrait' ? '縦' : '横'}`, s.weekendColor ? 'カラー' : 'モノクロ', s.wareki ? '和暦' : '西暦', `${WEEKDAYS_JA[s.weekStart]}曜始まり`].join('・')}
            >
            <Segmented
              label="カラーモード"
              value={s.weekendColor ? 1 : 0}
              options={[
                { value: 0, label: 'モノクロ', sub: '白黒＋枠線' },
                { value: 1, label: 'カラー', sub: '土日祝に色' },
              ]}
              onChange={(v) => patch({ weekendColor: v === 1 })}
            />
            <Segmented
              label="印刷の向き（どちらもA4 1枚に収めます）"
              value={s.orientation}
              options={[
                { value: 'landscape', label: 'A4 横' },
                { value: 'portrait', label: 'A4 縦' },
              ]}
              onChange={(v) => patch({ orientation: v })}
            />
            <Segmented
              label="年の表し方"
              value={s.wareki ? 1 : 0}
              options={[
                { value: 1, label: '和暦（令和）' },
                { value: 0, label: '西暦' },
              ]}
              onChange={(v) => patch({ wareki: v === 1 })}
            />
            <Segmented
              label="週の始まり"
              value={s.weekStart}
              options={[
                { value: 0, label: '日曜' },
                { value: 1, label: '月曜' },
              ]}
              onChange={(v) => patch({ weekStart: v as 0 | 1 })}
            />
            <Check checked={s.showHolidayName} onChange={(v) => patch({ showHolidayName: v })}>
              日付の横に祝日名を入れる
            </Check>
            </Fold>
          </section>

          <button
            type="button"
            onClick={() => {
              if (window.confirm('すべての設定を最初の状態に戻しますか？')) setS(defaultSettings())
            }}
            className="min-h-11 text-sm text-slate-500 underline"
          >
            最初の状態に戻す
          </button>
        </div>

        {/* PCでは、設定を下まで動かしてもカレンダーが見えたままになる */}
        <div className="min-w-0 space-y-3 lg:sticky lg:top-16 lg:max-h-[calc(100vh-4.5rem)] lg:overflow-y-auto lg:pb-2">
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <button
              type="button"
              onClick={handleExcel}
              disabled={busy}
              className="min-h-12 rounded-xl bg-teal-600 px-5 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {busy ? '作成中…' : `Excelをダウンロード（${months.length}か月分）`}
            </button>
            <button type="button" onClick={() => window.print()} className="min-h-12 rounded-xl border border-teal-600 bg-white px-5 text-sm font-bold text-teal-700 hover:bg-teal-50">
              印刷する
            </button>
          </div>

          {outOfRange && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              祝日データは{HOLIDAY_DATA_RANGE.from}〜{HOLIDAY_DATA_RANGE.to}年に対応しています。範囲外の月は祝日が反映されません。
            </p>
          )}

          {months.length > 1 && (
            <div className="flex items-center gap-2" role="group" aria-label="表示する月">
              <button type="button" disabled={viewIndex === 0} onClick={() => setView(viewIndex - 1)} className={`${subBtn} shrink-0`}>
                ＜ 前月
              </button>
              <select aria-label="表示する月" value={viewIndex} onChange={(e) => setView(Number(e.target.value))} className={`${input} text-center`}>
                {months.map(([y, m], i) => (
                  <option key={`${y}-${m}`} value={i}>
                    {y}年{m}月（{i + 1}/{months.length}）
                  </option>
                ))}
              </select>
              <button type="button" disabled={viewIndex === months.length - 1} onClick={() => setView(viewIndex + 1)} className={`${subBtn} shrink-0`}>
                次月 ＞
              </button>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-sm text-slate-600">
              日付を押すと、その日だけ<b>休み ⇔ 開館</b>を切り替えられます。
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">休みの種類</span>
              <div role="radiogroup" aria-label="日付を押したときの休みの種類" className="flex flex-wrap gap-1.5">
                {REST_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={brush === t}
                    onClick={() => setBrush(t)}
                    className={`min-h-11 rounded-lg border px-3 text-sm font-bold ${brush === t ? 'border-teal-600 ring-2 ring-inset ring-teal-500' : 'border-slate-300'}`}
                    style={{ background: s.styles[t].bg, color: s.styles[t].color }}
                  >
                    {names[t]}
                  </button>
                ))}
              </div>
              {overrideCount > 0 && (
                <button type="button" onClick={() => patch({ overrides: {} })} className="min-h-11 text-sm text-teal-700 underline">
                  押して変えた{overrideCount}日を元に戻す
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="min-w-[600px]">
              <SheetPreview settings={s} year={vy} month={vm} onPick={(iso) => setS((prev) => ({ ...prev, overrides: toggleDay(iso, brush, prev) }))} />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm text-slate-600">
            <p>
              {vm}月は 開館 <b className="tabular-nums">{counts.open}日</b>
              {REST_TYPES.filter((t) => counts[t] > 0).map((t) => (
                <span key={t}>
                  ・{names[t]} <b className="tabular-nums">{counts[t]}日</b>
                </span>
              ))}
            </p>
            <button type="button" onClick={handleShare} className="min-h-11 text-teal-700 underline">
              設定URLをコピー
            </button>
          </div>
          <p className="text-xs leading-relaxed text-slate-500">
            Excelは1か月が1シートで、A4（{s.orientation === 'portrait' ? '縦' : '横'}）1枚に収まる印刷設定が入っています。入力内容はサーバーに送信されません。設定はこの端末のブラウザ（localStorage）に保存されますが、担当者の名前は保存しません。設定URLにも施設名・場所・担当者の名前は入りません。
          </p>
        </div>
      </div>

      {/* 印刷用：選んだ月をすべて、1枚に1か月ずつ */}
      <div className="hidden print:block">
        {months.map(([y, m]) => (
          <div key={`${y}-${m}`} className="break-after-page break-inside-avoid last:break-after-auto">
            <SheetPreview settings={s} year={y} month={m} />
          </div>
        ))}
      </div>

      <div className="print:hidden">
        <AdSlot slot="facility-calendar-bottom" label="広告（ツール下部）" />
      </div>

      <ToolScreenshots toolId="facility-calendar" />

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

      <ToolSupplement toolId="facility-calendar" />

      <Guide />

      {toast && (
        <div role="status" className="fixed left-1/2 top-20 z-40 -translate-x-1/2 rounded-full bg-slate-800 px-5 py-2.5 text-sm text-white shadow-lg print:hidden">
          {toast}
        </div>
      )}
    </div>
  )
}
