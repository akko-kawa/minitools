/**
 * 生年月日の一括変換結果の Excel 生成（exceljs。呼び出し側で動的 import したモジュールを渡す）。
 */
import type * as ExcelJSTypes from 'exceljs'
import { formatJa } from '../../lib/isoDate'
import { formatWareki } from '../../lib/wareki'
import type { BulkResult } from './bulk'

type ExcelJSModule = typeof ExcelJSTypes

const FONT = '游ゴシック'
const thin = { style: 'thin' as const, color: { argb: 'FF7F7F7F' } }
const box = { top: thin, left: thin, bottom: thin, right: thin }
const fill = (hex: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: `FF${hex}` } })

export async function buildBulkXlsx(ExcelJS: ExcelJSModule, rows: BulkResult[], base: string): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'みんなのミニツール集'
  const HEAD_ROW = 4
  const ws = wb.addWorksheet('年齢一覧', {
    views: [{ state: 'frozen', ySplit: HEAD_ROW, showGridLines: false }],
    pageSetup: {
      paperSize: 9,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      printTitlesRow: `${HEAD_ROW}:${HEAD_ROW}`,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
    },
    headerFooter: { oddFooter: '&C&P / &N' },
  })
  const base10 = { name: FONT, size: 10.5 }
  const cols = [
    { h: 'No', w: 6 },
    { h: '氏名', w: 18 },
    { h: '生年月日（西暦）', w: 18 },
    { h: '生年月日（和暦）', w: 19 },
    { h: '満年齢', w: 8 },
    { h: '干支', w: 10 },
    { h: '元の入力', w: 16 },
    { h: 'エラー', w: 40 },
  ]
  cols.forEach((c, i) => (ws.getColumn(i + 1).width = c.w))

  ws.mergeCells('A1:H1')
  Object.assign(ws.getCell('A1'), { value: '生年月日 一括変換結果', font: { ...base10, size: 16, bold: true } })
  ws.getRow(1).height = 26
  ws.mergeCells('A2:H2')
  const errors = rows.filter((r) => r.error).length
  Object.assign(ws.getCell('A2'), {
    value: `基準日：${formatJa(base)}（${formatWareki(base)}）時点の満年齢　件数：${rows.length}件${errors ? `（エラー ${errors}件）` : ''}`,
    font: { ...base10, size: 10, color: { argb: 'FF555555' } },
  })

  const head = ws.getRow(HEAD_ROW)
  cols.forEach((c, i) =>
    Object.assign(head.getCell(i + 1), {
      value: c.h,
      font: { ...base10, bold: true },
      fill: fill('E7E6E6'),
      alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
      border: box,
    }),
  )
  head.height = 22

  rows.forEach((r, i) => {
    const row = ws.getRow(HEAD_ROW + 1 + i)
    const values = [r.no, r.name, r.seireki, r.wareki, r.age ?? '', r.eto, r.raw, r.error ?? '']
    values.forEach((v, c) => {
      Object.assign(row.getCell(c + 1), {
        value: v,
        font: { ...base10, color: c === 7 ? { argb: 'FFC00000' } : undefined },
        alignment: { horizontal: c === 0 || c === 4 ? 'center' : 'left', vertical: 'middle', wrapText: c === 7 },
        border: box,
        ...(r.error ? { fill: fill('FCE4E4') } : {}),
      })
    })
    // エラー文は折り返して表示するため、長い場合は行を高くする
    row.height = r.error && r.error.length > 22 ? 32 : 18
  })
  ws.autoFilter = { from: { row: HEAD_ROW, column: 1 }, to: { row: HEAD_ROW + rows.length, column: cols.length } }

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}
