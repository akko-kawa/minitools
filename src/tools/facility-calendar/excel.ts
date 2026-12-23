/**
 * 施設利用状況表（休館日カレンダー）の Excel 生成（exceljs）。1か月＝1シート、A4 1枚（縦・横）。
 * exceljs 本体は大きいので、呼び出し側で動的 import したモジュールを渡す。
 *
 * シートの並び（A〜H列）
 *   出力日・担当者名（右寄せ。入れた分だけ）→ タイトル（A:H結合）→ 施設名・場所・対象月（A=見出し、B〜=値）
 *   → 曜日（A=「曜日」、B〜H=日〜土）→ 週ごとに「日付行＋区分の行」
 */
import type * as ExcelJSTypes from 'exceljs'
import { WEEKDAYS_JA, toMs } from '../../lib/isoDate'
import { holidayName } from '../../lib/jpHolidays'
import {
  dateBg,
  dateColor,
  dayType,
  infoLines,
  metaLines,
  monthWeeks,
  monthsOf,
  rowHeights,
  slotsOf,
  titleOf,
  weekdayBg,
  weekdayColor,
  weekdayOrder,
  type Settings,
} from './calc'

type ExcelJSModule = typeof ExcelJSTypes

const FONT = '游ゴシック'
const argb = (hex: string) => `FF${hex.slice(1).toUpperCase()}`
const line = { style: 'thin' as const, color: { argb: 'FF595959' } }
const bold = { style: 'medium' as const, color: { argb: 'FF404040' } }
const box = { top: line, left: line, bottom: line, right: line }
const fill = (hex: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: argb(hex) } })
const center = { horizontal: 'center' as const, vertical: 'middle' as const, wrapText: true }

/** シート名に使えない文字を除き、31文字までにする */
export const safeSheetName = (name: string) => name.replace(/[\\/?*:[\]]/g, '').slice(0, 31) || 'Sheet'

export async function buildFacilityCalendarXlsx(ExcelJS: ExcelJSModule, s: Settings): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'みんなのミニツール集'
  const base = { name: FONT, size: 11 }
  const colored = (c?: string) => (c ? { color: { argb: argb(c) } } : {})
  const slots = slotsOf(s)
  const order = weekdayOrder(s)
  const meta = metaLines(s)
  const portrait = s.orientation === 'portrait'

  for (const [y, m] of monthsOf(s)) {
    const weeks = monthWeeks(y, m, s.weekStart)
    const info = infoLines(s, y, m)
    const h = rowHeights(meta.length, info.length, weeks.length, slots.length, s.orientation)
    const titleRow = meta.length + 1
    const headRow = titleRow + info.length + 1
    const lastRow = headRow + weeks.length * (slots.length + 1)
    // 区分が多くて行が低いときは、文字を小さくして罫線に重ならないようにする
    const slotSize = h.slot < 15 ? 9 : 11

    const ws = wb.addWorksheet(safeSheetName(`${y}年${m}月`), {
      views: [{ showGridLines: false }],
      pageSetup: {
        paperSize: 9, // A4
        orientation: portrait ? 'portrait' : 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 1,
        horizontalCentered: true,
        printArea: `A1:H${lastRow}`,
        margins: { left: 0.4, right: 0.4, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
      },
    })
    ws.getColumn(1).width = portrait ? 9 : 11
    for (let c = 2; c <= 8; c++) ws.getColumn(c).width = portrait ? 13 : 18

    // 右上：出力日・担当者名（H列に右寄せ。長い文字は左のセルへはみ出して表示される）
    meta.forEach((text, i) => {
      ws.getRow(i + 1).height = h.meta
      Object.assign(ws.getCell(i + 1, 8), { value: text, font: { ...base, size: 10 }, alignment: { horizontal: 'right', vertical: 'middle' } })
    })

    // タイトル
    ws.mergeCells(titleRow, 1, titleRow, 8)
    Object.assign(ws.getCell(titleRow, 1), { value: titleOf(s), font: { ...base, size: 16, bold: true }, alignment: center })
    ws.getRow(titleRow).height = h.title

    // 施設名・場所・対象月（未入力の項目は行ごと出さない）
    info.forEach(([k, v], i) => {
      const r = titleRow + 1 + i
      ws.getRow(r).height = h.info
      Object.assign(ws.getCell(r, 1), { value: `${k}：`, font: base, alignment: { horizontal: 'distributed', vertical: 'middle' } })
      ws.mergeCells(r, 2, r, 5)
      Object.assign(ws.getCell(r, 2), { value: v, font: base, alignment: { horizontal: 'left', vertical: 'middle' } })
    })

    // 曜日
    ws.getRow(headRow).height = h.head
    ;['曜日', ...order.map((w) => WEEKDAYS_JA[w])].forEach((v, i) => {
      const w = i ? order[i - 1] : -1
      Object.assign(ws.getCell(headRow, i + 1), {
        value: v,
        font: { ...base, bold: true, ...(i ? colored(weekdayColor(w, s)) : {}) },
        fill: fill((i && weekdayBg(w, s)) || '#F1F5F9'),
        alignment: center,
        border: { ...box, bottom: bold },
      })
    })

    weeks.forEach((week, wi) => {
      const r0 = headRow + 1 + wi * (slots.length + 1)
      const rLast = r0 + slots.length
      // 週の区切りが分かるよう、日付行の上と最後の区分の下を少し太く
      const edge = (r: number) => ({ ...box, ...(r === r0 ? { top: bold } : {}), ...(r === rLast ? { bottom: bold } : {}) })
      ws.getRow(r0).height = h.date
      ws.getCell(r0, 1).border = edge(r0)
      slots.forEach((name, si) => {
        const r = r0 + 1 + si
        ws.getRow(r).height = h.slot
        Object.assign(ws.getCell(r, 1), { value: name, font: { ...base, size: slotSize }, alignment: center, border: edge(r) })
      })

      week.forEach((iso, di) => {
        const c = di + 2
        const top = ws.getCell(r0, c)
        top.border = edge(r0)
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
          const weekendBg = dateBg(iso, s)
          if (bg) top.fill = bg
          else if (weekendBg) top.fill = fill(weekendBg)
        }

        if (st && s.textMode === 'merge' && slots.length > 1) ws.mergeCells(r0 + 1, c, rLast, c)
        slots.forEach((_, si) => {
          const r = r0 + 1 + si
          const cell = ws.getCell(r, c)
          cell.border = edge(r)
          cell.alignment = center
          cell.font = { ...base, size: Math.min(10, slotSize) }
          if (!st) return
          if (bg) cell.fill = bg
          if (s.textMode === 'merge') {
            cell.font = { ...base, size: 13, bold: true, ...colored(st.color) }
            if (si > 0) return
          } else cell.font = { ...base, size: slotSize, ...colored(st.color) }
          if (st.text.trim()) cell.value = st.text.trim()
        })
      })
    })
  }

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}
