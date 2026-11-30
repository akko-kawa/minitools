import { memo } from 'react'
import { WEEKDAYS_JA, daysInMonth, makeISO, weekday } from '../../lib/isoDate'
import { customPeriodOf, holidayName, isOpenedHoliday, offDayLabel, offReason, substituteOf, type Settings } from './calc'

interface Props {
  year: number
  month: number
  settings: Settings
  /** 枠で強調する日（基準日・開始日・終了日） */
  marked?: string[]
  /** 塗りつぶしで強調する日（結果日） */
  result?: string
  /** カウントされた営業日かどうか */
  isCounted: (iso: string) => boolean
}

function MiniCalendar({ year, month, settings, marked = [], result, isCounted }: Props) {
  const first = makeISO(year, month, 1)
  const lead = weekday(first)
  const days = daysInMonth(year, month)
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => makeISO(year, month, i + 1))]
  while (cells.length % 7) cells.push(null)

  // 祝日と、設定で発生した振替休日（独自）を一覧にする
  const holidays = Array.from({ length: days }, (_, i) => makeISO(year, month, i + 1))
    .map((iso) => {
      const name = holidayName(iso)
      if (name) return { iso, name, isSub: false }
      if (substituteOf(iso, settings)) return { iso, name: offDayLabel(iso, 'substitute', settings), isSub: true }
      return null
    })
    .filter((h): h is { iso: string; name: string; isSub: boolean } => h !== null)

  // この月にかかる独自休業期間（期間ごとに月内の最初と最後の日をまとめる）
  const customs = new Map<string, { label: string; first: number; last: number }>()
  if (settings.custom.length) {
    for (let d = 1; d <= days; d++) {
      const p = customPeriodOf(makeISO(year, month, d), settings)
      if (!p) continue
      const c = customs.get(p.id)
      if (c) c.last = d
      else customs.set(p.id, { label: p.label.trim() || '独自休業日', first: d, last: d })
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="mb-2 text-center text-sm font-bold text-slate-700">
        {year}年{month}月
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium">
        {WEEKDAYS_JA.map((w, i) => (
          <div key={w} className={i === 0 ? 'text-rose-500' : i === 6 ? 'text-sky-600' : 'text-slate-400'}>
            {w}
          </div>
        ))}
        {cells.map((iso, i) => {
          if (!iso) return <div key={`e${i}`} />
          const day = Number(iso.slice(8))
          const reason = offReason(iso, settings)
          const hName = holidayName(iso) ?? (reason === 'substitute' ? offDayLabel(iso, reason, settings) : undefined)
          const wd = weekday(iso)
          let cls = 'bg-white text-slate-700'
          if (reason === 'custom') cls = 'bg-violet-100 text-violet-700'
          else if (reason) cls = `bg-slate-100 ${wd === 6 && reason === 'weekly' ? 'text-sky-600' : 'text-rose-500'}`
          else if (isCounted(iso)) cls = 'bg-teal-50 text-teal-800 font-semibold'
          if (iso === result) cls = 'bg-teal-600 text-white font-bold shadow-sm'
          const ring = marked.includes(iso) ? 'ring-2 ring-blue-500 ring-offset-1' : ''
          const title = [hName, reason && !hName ? '休日' : null, isCounted(iso) && !reason ? '営業日（カウント）' : null].filter(Boolean).join(' / ')
          return (
            <div
              key={iso}
              title={title || undefined}
              className={`relative flex aspect-square items-center justify-center rounded-md text-sm tabular-nums ${cls} ${ring}`}
            >
              {day}
              {hName && <span className={`absolute bottom-0.5 h-1 w-1 rounded-full ${iso === result ? 'bg-white' : 'bg-rose-400'}`} />}
            </div>
          )
        })}
      </div>
      {(holidays.length > 0 || customs.size > 0) && (
        <ul className="mt-2 space-y-0.5 text-[11px] text-slate-500">
          {[...customs.entries()].map(([id, c]) => (
            <li key={id}>
              <span className="text-violet-500">■</span> {c.first === c.last ? `${c.first}日` : `${c.first}〜${c.last}日`} {c.label}
            </li>
          ))}
          {holidays.map((h) => (
            <li key={h.iso}>
              <span className={h.isSub ? 'text-amber-500' : 'text-rose-500'}>●</span> {Number(h.iso.slice(8))}日 {h.name}
              {!h.isSub && isOpenedHoliday(h.iso, settings) ? (
                <span className="text-teal-700">（定休日ですが祝日のため営業）</span>
              ) : (
                !h.isSub && !settings.holidays && <span className="text-slate-400">（営業日扱い）</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default memo(MiniCalendar)

export function CalendarLegend() {
  const item = (cls: string, label: string) => (
    <span className="inline-flex items-center gap-1">
      <span className={`inline-block h-3.5 w-3.5 rounded ${cls}`} />
      {label}
    </span>
  )
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
      {item('ring-2 ring-blue-500 bg-white', '基準日・開始/終了日')}
      {item('bg-teal-600', '結果日')}
      {item('bg-teal-50 border border-teal-200', 'カウントした営業日')}
      {item('bg-slate-100 border border-slate-200', '休日（土日祝など）')}
      {item('bg-violet-100 border border-violet-200', '独自の休業期間')}
    </div>
  )
}

/** from〜to を含む月の一覧。4か月以上なら最初と最後の月だけ返す */
export function monthsToShow(from: string, to: string): { months: [number, number][]; omitted: number } {
  const [fy, fm] = from.split('-').map(Number)
  const [ty, tm] = to.split('-').map(Number)
  const all: [number, number][] = []
  for (let y = fy, m = fm; y < ty || (y === ty && m <= tm); m === 12 ? ((y += 1), (m = 1)) : (m += 1)) {
    all.push([y, m])
    if (all.length > 400) break
  }
  if (all.length <= 3) return { months: all, omitted: 0 }
  return { months: [all[0], all[all.length - 1]], omitted: all.length - 2 }
}
