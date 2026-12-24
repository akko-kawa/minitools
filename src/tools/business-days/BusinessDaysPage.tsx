import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import AdSlot from '../../components/AdSlot'
import ToolCard from '../../components/ToolCard'
import NumberField from '../../components/ui/NumberField'
import Segmented from '../../components/ui/Segmented'
import { tools } from '../../data/tools'
import { usePageMeta } from '../../hooks/usePageMeta'
import { copyText } from '../../lib/exportSvgPng'
import { WEEKDAYS_JA, daysInMonth, formatJa, formatShort, isValidISO, makeISO, todayISO, ymd } from '../../lib/isoDate'
import {
  OFF_REASON_LABEL,
  addBusinessDays,
  conditionNote,
  countBusinessDays,
  isBusinessDay,
  offDayLabel,
  reasonLabel,
  SUBSTITUTE_OPTIONS,
  offLabel,
  rangeWarning,
  type OffReason,
  type Settings,
} from './calc'
import CustomPeriodsEditor from './CustomPeriodsEditor'
import Guide from './Guide'
import ToolDates from '../../components/ToolDates'
import ToolSupplement from '../../components/ToolSupplement'
import ToolScreenshots from '../../components/ToolScreenshots'
import MiniCalendar, { CalendarLegend, monthsToShow } from './MiniCalendar'
import { TAB_OPTIONS, defaultForm, parseForm, toSearchParams, type Direction, type FormState } from './state'

const TITLE = '営業日計算'
const SEO_TITLE = '営業日計算｜◯営業日後・前の日付と締切を祝日対応で逆算'
const RELATED = ['work-calendar', 'world-clock']

const QUICK: { n: number; dir: Direction; label: string }[] = [
  { n: 3, dir: 'after', label: '3営業日後' },
  { n: 5, dir: 'after', label: '5営業日後' },
  { n: 10, dir: 'after', label: '10営業日後' },
  { n: 3, dir: 'before', label: '3営業日前' },
  { n: 5, dir: 'before', label: '5営業日前' },
]

function DateField({ label, value, onChange, extra }: { label: string; value: string; onChange: (v: string) => void; extra?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 flex items-center justify-between text-sm font-medium text-slate-600">
        {label}
        {extra}
      </span>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
      />
    </label>
  )
}

function Toggle({ on, onClick, disabled, children }: { on: boolean; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      disabled={disabled}
      className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm font-medium transition disabled:opacity-40 ${
        on ? 'border-rose-400 bg-rose-50 text-rose-700' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
      }`}
    >
      <span className="mr-1">{on ? '✓' : '＋'}</span>
      {children}
    </button>
  )
}

const chip = 'min-h-10 rounded-full border border-slate-200 bg-white px-3 text-sm text-slate-600 hover:border-teal-400 active:bg-slate-50'

export default function BusinessDaysPage() {
  usePageMeta({
    title: SEO_TITLE,
    description:
      '基準日から「◯営業日後」「◯営業日前」の日付や、期間内の営業日数を日本の祝日・振替休日に対応して計算。定休曜日・年末年始・夏季休暇・初日算入の設定、カレンダー表示、結果コピーに対応した無料ツールです。',
  })

  const [searchParams, setSearchParams] = useSearchParams()
  const [form, setForm] = useState<FormState>(() => parseForm(searchParams))
  const [toast, setToast] = useState('')
  const s = form.settings

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))
  const setS = (patch: Partial<Settings>) => setForm((f) => ({ ...f, settings: { ...f.settings, ...patch } }))
  const toggleWeekday = (i: number) => setS({ off: s.off.map((v, j) => (j === i ? !v : v)) })

  // 設定をURLに反映（Safari の replaceState 回数制限を避けるため少し遅延）
  useEffect(() => {
    const t = window.setTimeout(() => setSearchParams(toSearchParams(form), { replace: true }), 400)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(''), 2200)
    return () => window.clearTimeout(t)
  }, [toast])

  const n = Number(form.n)
  const dirSign = form.dir === 'after' ? 1 : -1
  const dirLabel = form.dir === 'after' ? '後' : '前'

  const addRes = useMemo(() => {
    if (form.tab !== 'add') return null
    if (!isValidISO(form.base)) return { error: '基準日を入力してください。' }
    return addBusinessDays(form.base, n, dirSign, s)
  }, [form.tab, form.base, n, dirSign, s])

  const countRes = useMemo(() => {
    if (form.tab !== 'count') return null
    if (!isValidISO(form.start) || !isValidISO(form.end)) return { error: '開始日と終了日を入力してください。' }
    return countBusinessDays(form.start, form.end, s)
  }, [form.tab, form.start, form.end, s])

  // カレンダー表示用の情報
  const cal = useMemo(() => {
    if (form.tab === 'add' && addRes && !('error' in addRes)) {
      const counted = new Set(addRes.counted)
      const [a, b] = [form.base, addRes.result].sort()
      return { ...monthsToShow(a, b), marked: [form.base], result: addRes.result, isCounted: (iso: string) => counted.has(iso) }
    }
    if (form.tab === 'count' && countRes && !('error' in countRes)) {
      const { from, to } = countRes
      return {
        ...monthsToShow(form.start, form.end),
        marked: [form.start, form.end],
        result: undefined,
        isCounted: (iso: string) => iso >= from && iso <= to && isBusinessDay(iso, s),
      }
    }
    return null
  }, [form.tab, form.base, form.start, form.end, addRes, countRes, s])

  const warning =
    form.tab === 'add'
      ? addRes && !('error' in addRes) && rangeWarning(form.base, addRes.result)
      : isValidISO(form.start) && isValidISO(form.end) && rangeWarning(form.start, form.end)

  const resultText = (): string | null => {
    const note = conditionNote(s)
    if (form.tab === 'add' && addRes && !('error' in addRes)) {
      return `${formatJa(form.base)}の${n}営業日${dirLabel}は ${formatJa(addRes.result)} です${note}`
    }
    if (form.tab === 'count' && countRes && !('error' in countRes)) {
      return `${formatJa(form.start)}〜${formatJa(form.end)}の営業日数は ${countRes.businessDays}日 です（総日数${countRes.totalDays}日・休日${countRes.offDays}日）${note}`
    }
    return null
  }

  const handleCopy = async () => {
    const text = resultText()
    if (!text) return
    setToast((await copyText(text)) ? '結果をコピーしました' : 'コピーできませんでした')
  }

  const handleShare = async () => {
    const url = `${window.location.origin}${window.location.pathname}?${toSearchParams(form).toString()}`
    setToast((await copyText(url)) ? '設定URLをコピーしました' : 'コピーできませんでした')
  }

  const setRange = (start: string, end: string) => setForm((f) => ({ ...f, start, end }))
  const today = todayISO()
  const [ty, tm] = ymd(today)
  const nextY = tm === 12 ? ty + 1 : ty
  const nextM = tm === 12 ? 1 : tm + 1
  const error = form.tab === 'add' ? addRes && 'error' in addRes && addRes.error : countRes && 'error' in countRes && countRes.error

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold leading-tight">{TITLE}</h1>
        <ToolDates toolId="business-days" />
        <p className="mt-2 text-sm text-slate-500">
          土日・祝日（振替休日を含む）を除いて「◯営業日後」の日付や、期間内の営業日数を計算します。定休日や年末年始の設定もできます。
        </p>
      </header>

      <Segmented label="計算モード" value={form.tab} options={TAB_OPTIONS} onChange={(v) => set('tab', v)} cols={2} />

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        {/* 入力 */}
        <section aria-label="条件の入力" className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:self-start">
          {form.tab === 'add' ? (
            <>
              <DateField
                label="基準日"
                value={form.base}
                onChange={(v) => set('base', v)}
                extra={
                  form.base !== today && (
                    <button type="button" onClick={() => set('base', today)} className="text-xs font-normal text-teal-700 underline">
                      今日にする
                    </button>
                  )
                }
              />
              <div className="grid grid-cols-[1fr_auto] items-end gap-3">
                <NumberField label="営業日数" unit="日" value={form.n} onChange={(v) => set('n', v)} step={1} decimals={0} min={1} max={9999} />
                <Segmented
                  label="方向"
                  value={form.dir}
                  options={[
                    { value: 'after', label: '後' },
                    { value: 'before', label: '前' },
                  ]}
                  onChange={(v) => set('dir', v)}
                  cols={2}
                />
              </div>
              <div>
                <p className="mb-1 text-sm font-medium text-slate-600">よく使う計算</p>
                <div className="flex flex-wrap gap-2">
                  {QUICK.map((q) => {
                    const active = n === q.n && form.dir === q.dir
                    return (
                      <button
                        key={q.label}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, n: String(q.n), dir: q.dir }))}
                        className={`${chip} ${active ? '!border-teal-600 !bg-teal-600 !text-white' : ''}`}
                      >
                        {q.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <DateField label="開始日" value={form.start} onChange={(v) => set('start', v)} />
                <DateField label="終了日" value={form.end} onChange={(v) => set('end', v)} />
              </div>
              <div>
                <p className="mb-1 text-sm font-medium text-slate-600">期間をすばやく選ぶ</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={chip} onClick={() => setRange(makeISO(ty, tm, 1), makeISO(ty, tm, daysInMonth(ty, tm)))}>
                    今月
                  </button>
                  <button type="button" className={chip} onClick={() => setRange(makeISO(nextY, nextM, 1), makeISO(nextY, nextM, daysInMonth(nextY, nextM)))}>
                    来月
                  </button>
                  <button type="button" className={chip} onClick={() => setRange(today, makeISO(ty, tm, daysInMonth(ty, tm)))}>
                    今日〜月末
                  </button>
                  <button type="button" className={chip} onClick={() => setRange(today, makeISO(ty, 12, 31))}>
                    今日〜年末
                  </button>
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  {s.includeFirst ? '開始日も数えに含めます。' : '開始日は数えず、翌日から終了日までを数えます（初日不算入）。'}
                </p>
              </div>
            </>
          )}

          {/* カスタマイズ設定 */}
          <details className="group rounded-xl border border-slate-200 bg-slate-50 open:bg-white">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2">
              <span>
                <span className="block text-sm font-bold text-slate-700">休日・数え方の設定</span>
                <span className="block text-xs text-slate-500">
                  休日：{offLabel(s)} ／ 初日{s.includeFirst ? 'を含める' : '不算入'}
                </span>
              </span>
              <span className="text-slate-400 transition group-open:rotate-180">▾</span>
            </summary>
            <div className="space-y-4 border-t border-slate-200 p-3">
              <fieldset>
                <legend className="mb-1 text-sm font-medium text-slate-600">休みの曜日（タップで切り替え）</legend>
                <div className="grid grid-cols-7 gap-1">
                  {[1, 2, 3, 4, 5, 6, 0].map((i) => (
                    <button
                      key={i}
                      type="button"
                      aria-pressed={s.off[i]}
                      aria-label={`${WEEKDAYS_JA[i]}曜日を${s.off[i] ? '営業日' : '休み'}にする`}
                      onClick={() => toggleWeekday(i)}
                      className={`h-11 rounded-lg border text-sm font-bold ${
                        s.off[i] ? 'border-rose-400 bg-rose-50 text-rose-600' : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {WEEKDAYS_JA[i]}
                      <span className="block text-[10px] font-normal">{s.off[i] ? '休み' : '営業'}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-1">
                <Toggle on={s.holidays} onClick={() => setS({ holidays: !s.holidays })}>
                  日本の祝日を休み
                </Toggle>
                <Toggle on={s.newYear} onClick={() => setS({ newYear: !s.newYear })}>
                  年末年始（12/29〜1/3）
                </Toggle>
                <Toggle on={s.summer} onClick={() => setS({ summer: !s.summer })}>
                  夏季休暇（8/13〜8/15）
                </Toggle>
              </div>

              <CustomPeriodsEditor
                periods={s.custom}
                onChange={(custom) => setS({ custom })}
                refDate={form.tab === 'add' ? form.base : form.start}
              />

              <div>
                <Segmented
                  label="定休曜日と祝日が重なったとき"
                  value={s.substitute}
                  options={SUBSTITUTE_OPTIONS}
                  onChange={(v) => setS({ substitute: v })}
                  cols={1}
                />
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  {s.substitute === 'none' && '定休曜日に祝日が重なっても、その日が休みになるだけです。'}
                  {s.substitute === 'extra' &&
                    (s.holidays
                      ? '例：土曜休みで土曜が祝日なら、次の営業日（通常は月曜）も休みにします。日曜の祝日は法律上の振替休日が祝日に含まれるため対象外です。'
                      : '※「日本の祝日を休み」がOFFのため、この設定は無効です。')}
                  {s.substitute === 'shift' &&
                    '例：月曜定休で月曜が祝日なら、月曜は営業し、次の営業日（通常は火曜）を休みにします。「日本の祝日を休み」がOFF（祝日も営業）のお店でも使えます。'}
                </p>
              </div>

              <Segmented
                label="初日の扱い"
                value={s.includeFirst ? 'in' : 'ex'}
                options={[
                  { value: 'ex', label: '初日を含めない', sub: '民法準拠・一般的' },
                  { value: 'in', label: '初日を含める', sub: '当日を1日目に数える' },
                ]}
                onChange={(v) => setS({ includeFirst: v === 'in' })}
              />

              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, settings: defaultForm().settings }))}
                className="w-full rounded-lg py-2 text-sm text-slate-500 hover:bg-slate-100"
              >
                設定を初期値（土日祝休み・初日不算入）に戻す
              </button>
            </div>
          </details>
        </section>

        {/* 結果 */}
        <section aria-label="計算結果" className="min-w-0 space-y-4">
          <div className="rounded-2xl bg-teal-600 p-5 text-white shadow">
            {error ? (
              <p className="font-bold">{error}</p>
            ) : form.tab === 'add' && addRes && !('error' in addRes) ? (
              <>
                <p className="text-sm text-teal-100">
                  {formatJa(form.base, true)} の <b className="text-white">{n}営業日{dirLabel}</b>
                </p>
                <p className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{formatJa(addRes.result, true)}</p>
                <p className="mt-2 text-sm text-teal-100">
                  カレンダー上は {Math.abs(addRes.calendarDays)}日{dirLabel} ／ 途中の休日 {addRes.skipped.length}日
                </p>
              </>
            ) : countRes && !('error' in countRes) ? (
              <>
                <p className="text-sm text-teal-100">
                  {formatJa(form.start, true)} 〜 {formatJa(form.end, true)}
                </p>
                <p className="mt-1 text-4xl font-bold tabular-nums">
                  {countRes.businessDays}
                  <span className="ml-1 text-lg font-medium">営業日</span>
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[
                    ['総日数', countRes.totalDays],
                    ['休日', countRes.offDays],
                    ['営業日', countRes.businessDays],
                  ].map(([label, v]) => (
                    <div key={label} className="rounded-lg bg-white/15 py-2">
                      <div className="text-[11px] text-teal-100">{label}</div>
                      <div className="text-xl font-bold tabular-nums">{v}<span className="text-xs font-normal">日</span></div>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs text-teal-100">
                  休日の内訳：
                  {(Object.keys(OFF_REASON_LABEL) as OffReason[])
                    .filter((k) => countRes.breakdown[k] > 0)
                    .map((k) => `${k === 'weekly' ? `定休曜日（${offLabel({ ...s, holidays: false, newYear: false, summer: false, substitute: 'none' })}）` : reasonLabel(k, s)} ${countRes.breakdown[k]}日`)
                    .join(' ／ ') || 'なし'}
                  {!s.includeFirst && countRes.totalDays >= 0 && ' ※開始日は含まず'}
                </p>
              </>
            ) : null}
          </div>

          {warning && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">⚠ {warning}</p>}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopy}
              disabled={!resultText()}
              className="min-h-12 rounded-xl bg-teal-600 px-4 text-sm font-bold text-white shadow-sm hover:bg-teal-700 active:scale-[0.98] disabled:opacity-40"
            >
              結果をコピー
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="min-h-12 rounded-xl border border-teal-600 bg-white px-4 text-sm font-bold text-teal-700 hover:bg-teal-50 active:scale-[0.98]"
            >
              設定URLをコピー
            </button>
          </div>
          {resultText() && <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">コピー内容：{resultText()}</p>}

          {cal && (
            <div className="space-y-3">
              <CalendarLegend />
              <div className="grid gap-3 sm:grid-cols-2">
                {cal.months.map(([y, m], i) => (
                  <div key={`${y}-${m}`} className="contents">
                    {cal.omitted > 0 && i === 1 && (
                      <p className="col-span-full -my-1 text-center text-xs text-slate-400">… 途中の{cal.omitted}か月は省略 …</p>
                    )}
                    <MiniCalendar year={y} month={m} settings={s} marked={cal.marked} result={cal.result} isCounted={cal.isCounted} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {form.tab === 'add' && addRes && !('error' in addRes) && addRes.skipped.some((d) => d.reason !== 'weekly') && (
            <p className="text-xs text-slate-500">
              途中の祝日・特別休暇：
              {addRes.skipped
                .filter((d) => d.reason !== 'weekly')
                .map((d) => `${formatShort(d.iso)} ${offDayLabel(d.iso, d.reason, s)}`)
                .join('、')}
            </p>
          )}
          {form.tab === 'count' && countRes && !('error' in countRes) && countRes.specials.length > 0 && countRes.specials.length <= 40 && (
            <p className="text-xs text-slate-500">
              期間内の祝日・特別休暇：{countRes.specials.map((d) => `${formatShort(d.iso)} ${d.label}`).join('、')}
            </p>
          )}
        </section>
      </div>

      <AdSlot slot="business-days-bottom" label="広告（ツール下部）" />

      <ToolScreenshots toolId="business-days" />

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

      <ToolSupplement toolId="business-days" />

      <Guide />

      {toast && (
        <div role="status" className="fixed left-1/2 top-20 z-40 -translate-x-1/2 rounded-full bg-slate-800 px-5 py-2.5 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  )
}
