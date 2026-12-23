import type { CSSProperties } from 'react'
import { WEEKDAYS_JA, formatJa, ymd } from '../../lib/isoDate'
import { holidayName } from '../../lib/jpHolidays'
import {
  dateBg,
  dateColor,
  dayType,
  infoLines,
  metaLines,
  monthWeeks,
  rowHeights,
  slotsOf,
  titleOf,
  weekdayBg,
  weekdayColor,
  weekdayOrder,
  type Settings,
} from './calc'

interface Props {
  settings: Settings
  year: number
  month: number
  /** 日付を押したとき（印刷専用の表示では渡さない） */
  onPick?: (iso: string) => void
}

/** Excel と同じ並びの1か月分（画面・印刷兼用） */
export default function SheetPreview({ settings: s, year, month, onPick }: Props) {
  const weeks = monthWeeks(year, month, s.weekStart)
  const slots = slotsOf(s)
  const info = infoLines(s, year, month)
  const meta = metaLines(s)
  const h = rowHeights(meta.length, info.length, weeks.length, slots.length, s.orientation)
  const cell = 'border border-slate-500 p-0 text-center align-middle'
  // 画面では高さを詰め、印刷ではA4横いっぱいに広げる（--h は印刷時だけ使う）
  const rowH = (pt: number) => ({ '--h': `${pt * 0.96}pt` }) as CSSProperties

  return (
    <div className="print-exact p-3 text-slate-800 print:p-0 print:[zoom:var(--z)]" style={{ '--z': h.scale } as CSSProperties}>
      {meta.length > 0 && (
        <div className="text-right text-xs leading-5">
          {meta.map((x) => (
            <div key={x}>{x}</div>
          ))}
        </div>
      )}
      <div className="text-center text-lg font-bold">{titleOf(s)}</div>
      <table className="mb-1 text-sm">
        <tbody>
          {info.map(([k, v], i) => (
            <tr key={i}>
              <th className="pr-2 text-left font-normal">{k}：</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="w-full table-fixed border-collapse text-sm print:leading-none">
        <colgroup>
          <col style={{ width: '8%' }} />
        </colgroup>
        <thead>
          <tr className="h-7 bg-slate-100">
            <th className={cell}>曜日</th>
            {weekdayOrder(s).map((w) => (
              <th key={w} className={cell} style={{ color: weekdayColor(w, s), background: weekdayBg(w, s) }}>
                {WEEKDAYS_JA[w]}
              </th>
            ))}
          </tr>
        </thead>
        {weeks.map((week, wi) => (
          <tbody key={wi}>
            <tr className="h-8 lg:h-7 print:h-(--h)" style={rowH(h.date)}>
              <td className={cell} />
              {week.map((iso, i) => {
                if (!iso) return <td key={i} className={cell} />
                const t = dayType(iso, s)
                const hol = holidayName(iso)
                const label = (
                  <>
                    <b>{ymd(iso)[2]}</b>
                    {hol && s.showHolidayName && <span className="ml-1 text-[11px]">{hol}</span>}
                    {onPick && s.overrides[iso] && (
                      <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-500 print:hidden" title="個別設定" />
                    )}
                  </>
                )
                return (
                  <td key={i} className={cell} style={{ background: t === 'open' ? dateBg(iso, s) : s.styles[t].bg, color: dateColor(iso, s) }}>
                    {onPick ? (
                      <button
                        type="button"
                        onClick={() => onPick(iso)}
                        aria-label={`${formatJa(iso)}${hol ? ` ${hol}` : ''}：${t === 'open' ? '開館' : s.styles[t].text || '休み'}`}
                        className="relative block h-8 w-full lg:h-7 overflow-hidden whitespace-nowrap hover:bg-teal-100/60 focus-visible:outline-2 focus-visible:outline-teal-500 print:h-auto"
                      >
                        {label}
                      </button>
                    ) : (
                      <span className="block overflow-hidden whitespace-nowrap">{label}</span>
                    )}
                  </td>
                )
              })}
            </tr>
            {slots.map((name, si) => (
              <tr key={si} className={`h-7 lg:h-6 print:h-(--h) ${h.slot < 15 ? 'print:text-[8pt]' : ''}`} style={rowH(h.slot)}>
                <td className={cell}>{name}</td>
                {week.map((iso, i) => {
                  const t = iso ? dayType(iso, s) : 'open'
                  const merged = t !== 'open' && s.textMode === 'merge'
                  if (merged && si > 0) return null
                  const st = t === 'open' ? null : s.styles[t]
                  return (
                    <td
                      key={i}
                      rowSpan={merged ? slots.length : undefined}
                      onClick={iso && onPick ? () => onPick(iso) : undefined}
                      className={`${cell} ${iso && onPick ? 'cursor-pointer hover:bg-teal-50' : ''} ${merged ? 'text-base font-bold' : ''}`}
                      style={st ? { background: st.bg, color: st.color } : undefined}
                    >
                      {st?.text}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  )
}
