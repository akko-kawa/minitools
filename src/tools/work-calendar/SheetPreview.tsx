import { memo, type ReactNode } from 'react'
import { WEEKDAYS_JA, makeISO } from '../../lib/isoDate'
import { holidayName } from '../../lib/jpHolidays'
import { COLORS, DAY_TYPE_LABEL, dayType, monthMatrix, monthsOf, summaryText, titleOf, type DayType, type Stats, type WorkSettings } from './calc'

interface Props {
  settings: WorkSettings
  stats: Stats
  onToggle: (iso: string) => void
}

/** Excel と同じ A〜X 列（24列）の比率。A・I・Q は余白列 */
const COL_WIDTHS = Array.from({ length: 24 }, (_, i) => ([0, 8, 16].includes(i) ? 2.5 : 4.6))
const TOTAL = COL_WIDTHS.reduce((a, b) => a + b, 0)

const border = 'border border-[#7F7F7F]'
/** 日付・曜日セルの高さ（画面／印刷） */
const cellH = 'h-7 print:h-[6.1mm]'

function Spacer({ span = 1 }: { span?: number }) {
  return <td colSpan={span} />
}

/**
 * 画面プレビュー兼印刷用のシート。Excel 出力と同じ行・列構成で描画する。
 */
function SheetPreview({ settings: s, stats, onToggle }: Props) {
  const months = monthsOf(s)
  const rows: ReactNode[] = []

  for (let bi = 0; bi < 4; bi++) {
    const trio = [0, 1, 2].map((ci) => ({ ym: months[bi * 3 + ci], stat: stats.months[bi * 3 + ci] }))

    // 月見出し行
    rows.push(
      <tr key={`h${bi}`} className="h-8 print:h-[6.5mm]">
        {trio.map(({ ym: [y, m], stat }, ci) => [
          <Spacer key={`s${ci}`} />,
          <td key={`l${ci}`} colSpan={6} className="pb-0.5 align-bottom text-[13px] font-bold print:text-[10.5pt]">
            {y}年{m}月
          </td>,
          <td key={`c${ci}`} className="pb-0.5 text-center align-bottom text-[13px] font-bold tabular-nums print:text-[10.5pt]" title="出勤日数">
            {stat.work}
          </td>,
        ])}
      </tr>,
    )
    // 曜日行
    rows.push(
      <tr key={`w${bi}`} className="h-6 print:h-[5.3mm]">
        {trio.map((_, ci) => [
          <Spacer key={`s${ci}`} />,
          ...WEEKDAYS_JA.map((w) => (
            <td key={`${ci}${w}`} className={`${border} text-center text-xs font-bold print:text-[9pt]`} style={{ background: COLORS.header }}>
              {w}
            </td>
          )),
        ])}
      </tr>,
    )
    // 日付6行
    const matrices = trio.map(({ ym: [y, m] }) => monthMatrix(y, m))
    for (let wi = 0; wi < 6; wi++) {
      rows.push(
        <tr key={`d${bi}-${wi}`} className={cellH}>
          {trio.map(({ ym: [y, m] }, ci) => [
            <Spacer key={`s${ci}`} />,
            ...matrices[ci][wi].map((day, d) => {
              if (day === null) return <td key={`${ci}-${d}`} className={border} />
              const iso = makeISO(y, m, day)
              const t: DayType = dayType(iso, s)
              const overridden = iso in s.overrides
              const hName = holidayName(iso)
              const label = `${m}月${day}日${hName ? `（${hName}）` : ''}：${DAY_TYPE_LABEL[t]}${overridden ? '（個別設定）' : ''}`
              return (
                <td key={`${ci}-${d}`} className={`${border} p-0`} style={{ background: COLORS[t] }}>
                  <button
                    type="button"
                    onClick={() => onToggle(iso)}
                    title={`${label}　クリックで切り替え`}
                    aria-label={`${label}。クリックで区分を切り替え`}
                    className={`relative flex h-full w-full items-center justify-center text-[13px] font-bold tabular-nums hover:outline hover:outline-2 hover:-outline-offset-2 hover:outline-teal-500 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600 print:text-[9.5pt] ${cellH}`}
                  >
                    {day}
                    {/* 個別設定した日の目印（画面のみ） */}
                    {overridden && <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-amber-500 print:hidden" />}
                  </button>
                </td>
              )
            }),
          ])}
        </tr>,
      )
    }
    // 余白行
    if (bi < 3) rows.push(<tr key={`g${bi}`} className="h-3 print:h-[2.5mm]"><td colSpan={24} /></tr>)
  }

  return (
    <div id="work-calendar-sheet" className="print-exact bg-white p-3 text-slate-900 sm:p-5 print:p-0">
      <table className="w-full table-fixed border-collapse" style={{ fontFamily: '"Yu Gothic","游ゴシック","Hiragino Sans","Noto Sans JP",sans-serif' }}>
        <colgroup>
          {COL_WIDTHS.map((w, i) => (
            <col key={i} style={{ width: `${(w / TOTAL) * 100}%` }} />
          ))}
        </colgroup>
        <tbody>
          {/* 1行目：タイトル */}
          <tr className="h-9 print:h-[8mm]">
            <Spacer />
            <td colSpan={23} className="text-lg font-bold sm:text-xl print:text-[15pt]">
              {titleOf(s)}
            </td>
          </tr>
          {/* 2行目：要約 */}
          <tr className="h-6 print:h-[6mm]">
            <Spacer />
            <td colSpan={23} className="text-[12px] print:text-[9.5pt]">
              {summaryText(stats)}
            </td>
          </tr>
          {/* 3〜4行目：凡例（U列＋V:X結合） */}
          {(['legal', 'extra'] as const).map((t) => (
            <tr key={t} className="h-5 print:h-[5mm]">
              <Spacer span={20} />
              <td className={border} style={{ background: COLORS[t] }} />
              <td colSpan={3} className="pl-1 text-[11px] print:text-[8.5pt]">
                {DAY_TYPE_LABEL[t]}
              </td>
            </tr>
          ))}
          {/* 5行目：部署ラベル／年間就業日数 */}
          <tr className="h-7 print:h-[6mm]">
            <Spacer span={2} />
            <td colSpan={8} className="text-[13px] font-bold print:text-[10.5pt]">
              {s.dept}
            </td>
            <Spacer span={8} />
            <td colSpan={4} className="pr-1 text-right text-[12px] font-bold print:text-[9.5pt]">
              年間就業日数
            </td>
            <td colSpan={2} className="border-b-2 border-black text-center text-[14px] font-bold tabular-nums print:text-[11pt]">
              {stats.annual.toLocaleString()}日
            </td>
          </tr>
          {rows}
        </tbody>
      </table>
    </div>
  )
}

export default memo(SheetPreview)
