/**
 * 休館日カレンダーの Excel 生成（exceljs）。1か月＝1シート、A4横1枚。
 * exceljs 本体は大きいので、呼び出し側で動的 import したモジュールを渡す。
 */
import type * as ExcelJSTypes from 'exceljs'
import { WEEKDAYS_JA, toMs } from '../../lib/isoDate'
import { holidayName } from '../../lib/jpHolidays'
import {
  dateColor,
  dayType,
  infoLines,
  metaLines,
  monthWeeks,
  monthsOf,
  rowHeights,
  slotsOf,
  titleOf,
  weekdayColor,
  weekdayOrder,
  type Settings,
} from './calc'

type ExcelJSModule = typeof ExcelJSTypes

const FONT = '游ゴシック'
const argb = (hex: string) => `FF${hex.slice(1).toUpperCase()}`
const line = { style: 'thin' as const, color: { argb: 'FF595959' } }
const box = { top: line, left: line, bottom: line, right: line }
const fill = (hex: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: argb(hex) } })
const center = { horizontal: 'center' as const, vertical: 'middle' as const, wrapText: true }

export async function buildFacilityCalendarXlsx(ExcelJS: ExcelJSModule, s: Settings): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'みんなのミニツール集'
  const base = { name: FONT, size: 11 }
  const colored = (c?: string) => (c ? { color: { argb: argb(c) } } : {})
  const slots = slotsOf(s)
  const order = weekdayOrder(s)
  const meta = metaLines(s)

  for (const [y, m] of monthsOf(s)) {
    const weeks = monthWeeks(y, m, s.weekStart)
    const info = infoLines(s, y, m)
    const infoRows = Math.max(info.length, meta.length)
    const h = rowHeights(infoRows, weeks.length, slots.length)
    const headRow = infoRows + 2
    const lastRow = headRow + weeks.length * (slots.length + 1)

    const ws = wb.addWorksheet(`${y}年${m}月`, {
      views: [{ showGridLines: false }],
      pageSetup: {
        paperSize: 9, // A4
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 1,
        horizontalCentered: true,
        printArea: `A1:H${lastRow}`,
        margins: { left: 0.4, right: 0.4, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
      },
    })
    ws.getColumn(1).width = 10
    for (let c = 2; c <= 8; c++) ws.getColumn(c).width = 18.5

    // 1行目：タイトル
    ws.mergeCells(1, 1, 1, 8)
    Object.assign(ws.getCell(1, 1), { value: titleOf(s), font: { ...base, size: 16, bold: true }, alignment: center })
    ws.getRow(1).height = h.title

    // 左：館・施設・利用月 ／ 右：出力日・作成者
    for (let i = 0; i < infoRows; i++) {
      const r = i + 2
      ws.getRow(r).height = h.info
      if (info[i]) {
        Object.assign(ws.getCell(r, 1), {
          value: `${info[i][0]}：`,
          font: base,
          alignment: { horizontal: 'distributed', vertical: 'middle' },
        })
        ws.mergeCells(r, 2, r, 5)
        Object.assign(ws.getCell(r, 2), { value: info[i][1], font: base, alignment: { horizontal: 'left', vertical: 'middle' } })
      }
      if (meta[i]) {
        ws.mergeCells(r, 6, r, 8)
        Object.assign(ws.getCell(r, 6), { value: meta[i], font: { ...base, size: 10 }, alignment: { horizontal: 'right', vertical: 'middle' } })
      }
    }

    // 曜日
    ws.getRow(headRow).height = h.head
    ;['曜日', ...order.map((w) => WEEKDAYS_JA[w])].forEach((v, i) => {
      Object.assign(ws.getCell(headRow, i + 1), {
        value: v,
        font: { ...base, bold: true, ...(i ? colored(weekdayColor(order[i - 1], s)) : {}) },
        fill: fill('#F1F5F9'),
        alignment: center,
        border: box,
      })
    })

    weeks.forEach((week, wi) => {
      const r0 = headRow + 1 + wi * (slots.length + 1)
      ws.getRow(r0).height = h.date
      ws.getCell(r0, 1).border = box
      slots.forEach((name, si) => {
        ws.getRow(r0 + 1 + si).height = h.slot
        Object.assign(ws.getCell(r0 + 1 + si, 1), { value: name, font: base, alignment: center, border: box })
      })

      week.forEach((iso, di) => {
        const c = di + 2
        const top = ws.getCell(r0, c)
        top.border = box
        const type = iso ? dayType(iso, s) : 'open'
        const st = type === 'open' ? null : s.styles[type]
        const bg = st && st.bg !== '#FFFFFF' ? fill(st.bg) : undefined

        if (iso) {
          const hol = s.showHolidayName ? holidayName(iso) : undefined
          // 値は日付のまま、表示形式で「1　元日」のように見せる
          top.value = new Date(toMs(iso))
          top.numFmt = hol ? `d"　${hol}"` : 'd'
          top.font = { ...base, bold: true, ...colored(dateColor(iso, s)) }
          top.alignment = { horizontal: 'center', vertical: 'middle', shrinkToFit: true }
          if (bg) top.fill = bg
        }

        if (st && s.textMode === 'merge' && slots.length > 1) ws.mergeCells(r0 + 1, c, r0 + slots.length, c)
        slots.forEach((_, si) => {
          const cell = ws.getCell(r0 + 1 + si, c)
          cell.border = box
          cell.alignment = center
          cell.font = { ...base, size: 10 }
          if (!st) return
          if (bg) cell.fill = bg
          if (s.textMode === 'merge') {
            cell.font = { ...base, size: 13, bold: true, ...colored(st.color) }
            if (si > 0) return
          } else cell.font = { ...base, ...colored(st.color) }
          if (st.text.trim()) cell.value = st.text.trim()
        })
      })
    })
  }

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}
