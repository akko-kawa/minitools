/**
 * 年間勤務カレンダーの Excel 生成（exceljs）。
 * exceljs 本体は大きいので、呼び出し側で動的 import したモジュールを渡す（Node の検証スクリプトからも使える）。
 */
import type * as ExcelJSTypes from 'exceljs'
import { WEEKDAYS_JA, makeISO } from '../../lib/isoDate'
import { COLORS, computeStats, dayType, hoursOf, monthMatrix, monthsOf, summaryText, titleOf, type WorkSettings } from './calc'

type ExcelJSModule = typeof ExcelJSTypes

/** 各段の開始行（月見出し行）と、各列の月の開始列（B / J / R） */
export const BLOCK_ROWS = [6, 15, 24, 33] as const
export const BLOCK_COLS = [2, 10, 18] as const
const MARGIN_COLS = [1, 9, 17]

const FONT = '游ゴシック'
const argb = (hex: string) => `FF${hex.replace('#', '').toUpperCase()}`
const col = (n: number) => String.fromCharCode(64 + n) // 1→A … 24→X
const thin = { style: 'thin' as const, color: { argb: 'FF7F7F7F' } }
const box = { top: thin, left: thin, bottom: thin, right: thin }
const fill = (hex: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: argb(hex) } })

/** 各月の出勤日数セル（H6, P6, X6, H15 …） */
export const monthCountCells = BLOCK_ROWS.flatMap((r) => BLOCK_COLS.map((c) => `${col(c + 6)}${r}`))

export async function buildWorkCalendarXlsx(ExcelJS: ExcelJSModule, s: WorkSettings): Promise<ArrayBuffer> {
  const st = computeStats(s)
  const hours = hoursOf(s)
  const wb = new ExcelJS.Workbook()
  wb.creator = 'みんなのミニツール集'
  wb.calcProperties.fullCalcOnLoad = true

  const ws = wb.addWorksheet('勤務カレンダー', {
    views: [{ showGridLines: false }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      horizontalCentered: true,
      printArea: 'A1:X40',
      margins: { left: 0.25, right: 0.25, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  })

  // 列幅：A・I・Q は余白列、それ以外は日付列
  for (let c = 1; c <= 24; c++) ws.getColumn(c).width = MARGIN_COLS.includes(c) ? 2.5 : 4.6
  const base = { name: FONT, size: 10 }

  // 1行目：タイトル
  ws.mergeCells('B1:X1')
  Object.assign(ws.getCell('B1'), {
    value: titleOf(s),
    font: { ...base, size: 16, bold: true },
    alignment: { horizontal: 'left', vertical: 'middle' },
  })
  ws.getRow(1).height = 28

  // 2行目：年間就業日数・平均（W5 を参照する数式。月別日数を書き換えると連動する）
  ws.mergeCells('B2:X2')
  Object.assign(ws.getCell('B2'), {
    value: {
      formula:
        `"年間就業日数："&TEXT(W5,"#,##0")&"日、１ヶ月平均所定労働日数："&TEXT(ROUND(W5/12,2),"0.00")` +
        `&"日、１ヶ月平均所定労働時間："&TEXT(ROUND(W5/12*${hours},2),"0.00")&"時間"`,
      result: summaryText(st),
    },
    font: { ...base, size: 10.5 },
    alignment: { horizontal: 'left', vertical: 'middle' },
  })
  ws.getRow(2).height = 20

  // 3〜4行目：凡例
  const legend = (row: number, color: string, label: string) => {
    Object.assign(ws.getCell(`U${row}`), { fill: fill(color), border: box })
    ws.mergeCells(`V${row}:X${row}`)
    Object.assign(ws.getCell(`V${row}`), { value: label, font: { ...base, size: 9 }, alignment: { horizontal: 'left', vertical: 'middle', indent: 1 } })
  }
  legend(3, COLORS.legal, '法定休日')
  legend(4, COLORS.extra, '法定外休日')

  // 5行目：部署・区分ラベル／年間就業日数
  if (s.dept.trim()) {
    ws.mergeCells('C5:J5')
    Object.assign(ws.getCell('C5'), { value: s.dept, font: { ...base, size: 11, bold: true }, alignment: { horizontal: 'left', vertical: 'middle' } })
  }
  ws.mergeCells('S5:V5')
  Object.assign(ws.getCell('S5'), { value: '年間就業日数', font: { ...base, bold: true }, alignment: { horizontal: 'right', vertical: 'middle' } })
  ws.mergeCells('W5:X5')
  Object.assign(ws.getCell('W5'), {
    value: { formula: `SUM(${monthCountCells.join(',')})`, result: st.annual },
    numFmt: '#,##0"日"',
    font: { ...base, size: 12, bold: true },
    alignment: { horizontal: 'center', vertical: 'middle' },
    border: { bottom: { style: 'medium' as const, color: { argb: 'FF000000' } } },
  })
  for (const r of [3, 4, 5]) ws.getRow(r).height = 17

  // 月ブロック
  const months = monthsOf(s)
  BLOCK_ROWS.forEach((r0, bi) => {
    ws.getRow(r0).height = 20
    ws.getRow(r0 + 1).height = 16
    for (let i = 2; i < 8; i++) ws.getRow(r0 + i).height = 18
    ws.getRow(r0 + 8).height = 9

    BLOCK_COLS.forEach((c0, ci) => {
      const [y, m] = months[bi * 3 + ci]
      const stat = st.months[bi * 3 + ci]

      // 月見出し：左6列結合＋右端に出勤日数
      ws.mergeCells(r0, c0, r0, c0 + 5)
      Object.assign(ws.getCell(r0, c0), {
        value: `${y}年${m}月`,
        font: { ...base, size: 11, bold: true },
        alignment: { horizontal: 'left', vertical: 'middle' },
      })
      Object.assign(ws.getCell(r0, c0 + 6), {
        value: stat.work,
        font: { ...base, size: 11, bold: true },
        alignment: { horizontal: 'center', vertical: 'middle' },
      })

      // 曜日行
      WEEKDAYS_JA.forEach((w, d) => {
        Object.assign(ws.getCell(r0 + 1, c0 + d), {
          value: w,
          font: { ...base, bold: true },
          fill: fill(COLORS.header),
          alignment: { horizontal: 'center', vertical: 'middle' },
          border: box,
        })
      })

      // 日付6行
      monthMatrix(y, m).forEach((week, wi) => {
        week.forEach((day, d) => {
          const cell = ws.getCell(r0 + 2 + wi, c0 + d)
          cell.border = box
          cell.alignment = { horizontal: 'center', vertical: 'middle' }
          if (day === null) return
          const t = dayType(makeISO(y, m, day), s)
          cell.value = day
          cell.font = { ...base, bold: true }
          if (t !== 'work') cell.fill = fill(COLORS[t])
        })
      })
    })
  })

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}
