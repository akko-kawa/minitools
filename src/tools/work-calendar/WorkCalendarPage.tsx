import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import AdSlot from '../../components/AdSlot'
import ToolCard from '../../components/ToolCard'
import NumberField from '../../components/ui/NumberField'
import { tools } from '../../data/tools'
import { usePageMeta } from '../../hooks/usePageMeta'
import { downloadBlob, XLSX_MIME } from '../../lib/download'
import { copyText } from '../../lib/exportSvgPng'
import { WEEKDAYS_JA, makeISO } from '../../lib/isoDate'
import { HOLIDAY_DATA_RANGE, isOutOfHolidayRange } from '../../lib/jpHolidays'
import {
  COLORS,
  DAY_TYPE_LABEL,
  computeStats,
  defaultSettings,
  defaultTitle,
  hoursOf,
  monthsOf,
  toggleOverride,
  type DayType,
  type WorkSettings,
} from './calc'
import Guide from './Guide'
import ToolDates from '../../components/ToolDates'
import ToolSupplement from '../../components/ToolSupplement'
import ToolScreenshots from '../../components/ToolScreenshots'
import SheetPreview from './SheetPreview'
import { loadSaved, parseSettings, saveLocal, toSearchParams } from './state'

const TITLE = '会社の年間カレンダー作成'
const SEO_TITLE = '会社の年間カレンダー作成｜年間休日・労働日数を計算しExcel出力'
const RELATED = ['business-days', 'timetable']
const TYPES: DayType[] = ['work', 'legal', 'extra']
const SHORT: Record<DayType, string> = { work: '出勤', legal: '法定休', extra: '法定外' }
const YEARS = Array.from({ length: HOLIDAY_DATA_RANGE.to - 2000 + 1 }, (_, i) => 2000 + i)

/** 出勤／法定休日／法定外休日 の3択ボタン */
function TypePicker({ value, onChange, label }: { value: DayType; onChange: (t: DayType) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-1">
      {TYPES.map((t) => {
        const active = value === t
        return (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(t)}
            className={`h-9 rounded-md border text-xs font-medium transition ${
              active ? 'border-slate-500 font-bold text-slate-900 shadow-sm' : 'border-slate-200 text-slate-400 hover:border-slate-300'
            }`}
            style={{ background: active ? COLORS[t] : '#fff' }}
          >
            {SHORT[t]}
          </button>
        )
      })}
    </div>
  )
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-sm font-bold text-slate-700">{title}</h2>
      {children}
    </section>
  )
}

const input =
  'h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100'

export default function WorkCalendarPage() {
  usePageMeta({
    title: SEO_TITLE,
    description:
      '日本の祝日に対応した年度の勤務カレンダーを作成し、色分け・罫線・数式・印刷設定つきのExcelでダウンロード。法定休日・法定外休日の設定、年間就業日数・1ヶ月平均所定労働日数・労働時間を自動計算します。',
  })

  const [searchParams, setSearchParams] = useSearchParams()
  const [s, setS] = useState<WorkSettings>(() => {
    if (searchParams.has('fy')) return parseSettings(searchParams)
    const saved = loadSaved()
    return saved ? parseSettings(new URLSearchParams(saved)) : defaultSettings()
  })
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)

  const patch = (p: Partial<WorkSettings>) => setS((prev) => ({ ...prev, ...p }))
  const onToggle = useCallback((iso: string) => setS((prev) => ({ ...prev, overrides: toggleOverride(iso, prev) })), [])

  // 設定をURLと端末内に保存（Safari の replaceState 回数制限を避けるため少し遅延）
  useEffect(() => {
    const t = window.setTimeout(() => {
      const sp = toSearchParams(s)
      setSearchParams(sp, { replace: true })
      saveLocal(sp.toString())
    }, 400)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(''), 2200)
    return () => window.clearTimeout(t)
  }, [toast])

  const stats = useMemo(() => computeStats(s), [s])
  const months = monthsOf(s)
  const overrideCount = Object.keys(s.overrides).length
  const outOfRange = months.some(([y, m]) => isOutOfHolidayRange(makeISO(y, m, 1)))
  const firstHalfLabel = `${months[0][1]}〜${months[5][1]}月`
  const secondHalfLabel = `${months[6][1]}〜${months[11][1]}月`

  const handleExcel = async () => {
    setBusy(true)
    try {
      // exceljs は大きいので押したときだけ読み込む
      const [mod, { buildWorkCalendarXlsx }] = await Promise.all([import('exceljs'), import('./excel')])
      const ExcelJS = ((mod as unknown as { default?: typeof mod }).default ?? mod) as typeof mod
      const buf = await buildWorkCalendarXlsx(ExcelJS, s)
      const name = (s.title.trim() || defaultTitle(s)).replace(/[\\/:*?"<>|\s]+/g, '_')
      downloadBlob(buf, `${name}.xlsx`, XLSX_MIME)
      setToast('Excelファイルを保存しました')
    } catch (e) {
      console.error(e)
      setToast('Excelファイルの作成に失敗しました')
    } finally {
      setBusy(false)
    }
  }

  const handleShare = async () => {
    const url = `${window.location.origin}${window.location.pathname}?${toSearchParams(s).toString()}`
    setToast((await copyText(url)) ? '設定URLをコピーしました' : 'コピーできませんでした')
  }

  const resetOverrides = () => {
    if (overrideCount && window.confirm(`日付ごとの個別設定（${overrideCount}件）をすべて解除しますか？`)) patch({ overrides: {} })
  }
  const resetAll = () => {
    if (window.confirm('すべての設定を初期状態に戻しますか？')) setS(defaultSettings())
  }

  return (
    <div className="space-y-6 print:space-y-0">
      <header className="print:hidden">
        <h1 className="text-2xl font-bold leading-tight">{TITLE}</h1>
        <ToolDates toolId="work-calendar" />
        <p className="mt-2 text-sm text-slate-500">
          曜日・祝日のルールで休日を一括設定し、日付をクリックして個別に調整。年間就業日数や平均所定労働時間を自動計算し、A4縦1枚のExcel・印刷用カレンダーを作成します。
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr] print:block">
        {/* コントロールパネル */}
        <div className="space-y-4 print:hidden">
          <Panel title="1. 基本設定">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-600">対象年度</span>
                <select value={s.fy} onChange={(e) => patch({ fy: Number(e.target.value) })} className={input}>
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}年{s.startMonth === 1 ? '' : '度'}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-600">開始月</span>
                <select value={s.startMonth} onChange={(e) => patch({ startMonth: Number(e.target.value) })} className={input}>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>
                      {m}月始まり
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="-mt-1 text-xs text-slate-400">
              期間：{months[0][0]}年{months[0][1]}月〜{months[11][0]}年{months[11][1]}月
            </p>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-600">タイトル</span>
              <input type="text" value={s.title} maxLength={60} placeholder={defaultTitle(s)} onChange={(e) => patch({ title: e.target.value })} className={input} />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-600">部署・区分ラベル（任意）</span>
              <input type="text" value={s.dept} maxLength={30} placeholder="例：《事務局》" onChange={(e) => patch({ dept: e.target.value })} className={input} />
            </label>
            <NumberField
              label="1日の所定労働時間"
              unit="時間"
              value={s.hours}
              onChange={(v) => patch({ hours: v })}
              step={0.25}
              decimals={2}
              min={0}
              max={24}
            />
          </Panel>

          <Panel title="2. 休日の自動設定">
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-slate-600">曜日ごとの区分</p>
              {[0, 1, 2, 3, 4, 5, 6].map((w) => (
                <div key={w} className="grid grid-cols-[2rem_1fr] items-center gap-2">
                  <span className={`text-center text-sm font-bold ${w === 0 ? 'text-rose-500' : w === 6 ? 'text-sky-600' : 'text-slate-600'}`}>
                    {WEEKDAYS_JA[w]}
                  </span>
                  <TypePicker
                    label={`${WEEKDAYS_JA[w]}曜日の区分`}
                    value={s.weekdays[w]}
                    onChange={(t) => patch({ weekdays: s.weekdays.map((v, i) => (i === w ? t : v)) })}
                  />
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-slate-600">日本の祝日（振替休日を含む）</p>
              <TypePicker label="祝日の区分" value={s.holiday} onChange={(t) => patch({ holiday: t })} />
            </div>
            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  ['newYear', '年末年始（12/29〜1/3）を法定外休日に'],
                  ['summer', '夏季休暇（8/13〜8/15）を法定外休日に'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={s[key]}
                  onClick={() => patch({ [key]: !s[key] })}
                  className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm font-medium transition ${
                    s[key] ? 'border-sky-400 bg-[#C9DAF8] text-slate-800' : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <span className="mr-1">{s[key] ? '✓' : '＋'}</span>
                  {label}
                </button>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              複数のルールが重なる日は「法定休日 ＞ 法定外休日 ＞ 出勤」の強い方を採用します（例：日曜の祝日は法定休日）。
            </p>
          </Panel>

          <Panel title="3. 日付ごとの個別設定">
            <p className="text-xs leading-relaxed text-slate-500">
              右のカレンダーの日付をクリックするたびに「出勤 → 法定休日 → 法定外休日」と切り替わります。創立記念日・計画年休・休館日などに。
              個別設定した日には <span className="inline-block h-2 w-2 rounded-full bg-amber-500 align-middle" /> が付きます。
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={resetOverrides}
                disabled={!overrideCount}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                個別設定をリセット{overrideCount ? `（${overrideCount}）` : ''}
              </button>
              <button type="button" onClick={resetAll} className="min-h-11 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-600 hover:bg-slate-50">
                設定をすべてリセット
              </button>
            </div>
          </Panel>
        </div>

        {/* 集計＋プレビュー */}
        <div className="min-w-0 space-y-4">
          <section aria-label="集計" className="space-y-3 print:hidden">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div className="rounded-xl bg-teal-600 p-3 text-white">
                <div className="text-xs text-teal-100">年間就業日数</div>
                <div className="text-2xl font-bold tabular-nums">
                  {stats.annual}
                  <span className="ml-0.5 text-sm font-medium">日</span>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-xs text-slate-500">1ヶ月平均所定労働日数</div>
                <div className="text-2xl font-bold tabular-nums">
                  {stats.avgDays.toFixed(2)}
                  <span className="ml-0.5 text-sm font-medium text-slate-500">日</span>
                </div>
              </div>
              <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-3 sm:col-span-1">
                <div className="text-xs text-slate-500">1ヶ月平均所定労働時間（{hoursOf(s)}h/日）</div>
                <div className="text-2xl font-bold tabular-nums">
                  {stats.avgHours.toFixed(2)}
                  <span className="ml-0.5 text-sm font-medium text-slate-500">時間</span>
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
              <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
                <span>
                  上半期（{firstHalfLabel}）：<b className="tabular-nums text-slate-800">{stats.firstHalf}日</b>
                </span>
                <span>
                  下半期（{secondHalfLabel}）：<b className="tabular-nums text-slate-800">{stats.secondHalf}日</b>
                </span>
                <span className="text-slate-400">
                  休日 {stats.legalTotal + stats.extraTotal}日（法定 {stats.legalTotal}／法定外 {stats.extraTotal}）
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1 text-center text-xs">
                {stats.months.map((m) => (
                  <div key={`${m.y}-${m.m}`} className="rounded-md bg-slate-50 py-1">
                    <div className="text-slate-400">{m.m}月</div>
                    <div className="font-bold tabular-nums text-slate-700">{m.work}</div>
                  </div>
                ))}
              </div>
            </div>
            {outOfRange && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                ⚠ 祝日データは{HOLIDAY_DATA_RANGE.from}〜{HOLIDAY_DATA_RANGE.to}年に対応しています。範囲外の月は祝日が反映されません。
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExcel}
                disabled={busy}
                className="min-h-12 rounded-xl bg-[#1d6f42] px-4 text-sm font-bold text-white shadow-sm hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
              >
                {busy ? '作成中…' : 'Excel (.xlsx) をダウンロード'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-12 rounded-xl border border-teal-600 bg-white px-4 text-sm font-bold text-teal-700 hover:bg-teal-50 active:scale-[0.98]"
              >
                印刷する（PDF保存）
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                日付をクリックで <b>{DAY_TYPE_LABEL.work}</b> → <b>{DAY_TYPE_LABEL.legal}</b> → <b>{DAY_TYPE_LABEL.extra}</b> を切り替え
              </span>
              <button type="button" onClick={handleShare} className="shrink-0 text-teal-700 underline">
                設定URLをコピー
              </button>
            </div>
          </section>

          {/* プレビュー（印刷時はここだけが出る） */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm print:overflow-visible print:rounded-none print:border-0 print:shadow-none">
            <div className="min-w-[680px] print:min-w-0">
              <SheetPreview settings={s} stats={stats} onToggle={onToggle} />
            </div>
          </div>
          <p className="text-xs text-slate-400 print:hidden">
            ※ 印刷時は、ブラウザの印刷画面で「用紙：A4・縦」「余白：デフォルト」「背景のグラフィック：オン」を選ぶと色付きで1枚に収まります。
          </p>
        </div>
      </div>

      <div className="print:hidden">
        <AdSlot slot="work-calendar-bottom" label="広告（ツール下部）" />
      </div>

      <ToolScreenshots toolId="work-calendar" />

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

      <ToolSupplement toolId="work-calendar" />

      <Guide />

      {toast && (
        <div role="status" className="fixed left-1/2 top-20 z-40 -translate-x-1/2 rounded-full bg-slate-800 px-5 py-2.5 text-sm text-white shadow-lg print:hidden">
          {toast}
        </div>
      )}
    </div>
  )
}
