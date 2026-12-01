/**
 * 持ち物リストの Excel 生成（exceljs。呼び出し側で動的 import したモジュールを渡す）。
 * バッグごとに1シート。小計＝単体重量×数量、合計＝SUM、カテゴリ小計＝SUMIF の数式入り。
 */
import type * as ExcelJSTypes from 'exceljs'
import { CATEGORIES, bagLabel, groupByCat, itemGrams, itemLabel, itemQty, limitG, num, summarize, type Bag } from './model'

type ExcelJSModule = typeof ExcelJSTypes
type Worksheet = ExcelJSTypes.Worksheet
type V = ExcelJSTypes.CellValue

const FONT = '游ゴシック'
const thin = { style: 'thin' as const, color: { argb: 'FF7F7F7F' } }
const box = { top: thin, left: thin, bottom: thin, right: thin }
const fill = (hex: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: `FF${hex}` } })
const base = { name: FONT, size: 10.5 }
const HEAD = 'D9E1F2'
const TOTAL = 'E2EFDA'
const HEAD_ROW = 6
const f = (formula: string, result: number | string): V => ({ formula, result }) as V

function cell(ws: Worksheet, r: number, c: number, value: V, opt: { fmt?: string; align?: 'left' | 'center' | 'right'; bold?: boolean; bg?: string; size?: number } = {}) {
  Object.assign(ws.getCell(r, c), {
    value,
    font: { ...base, bold: !!opt.bold, size: opt.size ?? base.size },
    numFmt: opt.fmt,
    alignment: { horizontal: opt.align ?? (typeof value === 'string' ? 'left' : 'right'), vertical: 'middle', wrapText: opt.align === 'left' },
    border: box,
    ...(opt.bg ? { fill: fill(opt.bg) } : {}),
  })
}

/** シート名に使えない文字を除去し、31文字以内・重複なしにする */
function sheetName(name: string, used: Set<string>): string {
  const baseName = name.replace(/[\\/?*[\]:]/g, '').slice(0, 28) || 'バッグ'
  let n = baseName
  for (let i = 2; used.has(n); i++) n = `${baseName}(${i})`
  used.add(n)
  return n
}

function addBagSheet(wb: ExcelJSTypes.Workbook, b: Bag, index: number, name: string, today: string) {
  const s = summarize(b)
  const ws = wb.addWorksheet(name, {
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
  const cols = [
    { h: 'チェック', w: 7 },
    { h: 'カテゴリ', w: 16 },
    { h: '品名', w: 30 },
    { h: '区分', w: 10 },
    { h: '単体重量(g)', w: 11 },
    { h: '数量', w: 6 },
    { h: '小計重量(g)', w: 11 },
    { h: '備考・期限メモ', w: 24 },
  ]
  cols.forEach((c, i) => (ws.getColumn(i + 1).width = c.w))

  ws.mergeCells('A1:H1')
  Object.assign(ws.getCell('A1'), { value: `${bagLabel(b, index)}　持ち物チェックリスト`, font: { ...base, size: 15, bold: true }, alignment: { vertical: 'middle' } })
  ws.getRow(1).height = 26

  const groups = groupByCat(b.items)
  const ordered = groups.flatMap((g) => g.items)
  const F = HEAD_ROW + 1
  const L = F + Math.max(ordered.length, 1) - 1
  const T = F + ordered.length
  const has = ordered.length > 0
  const range = (col: string) => `${col}${F}:${col}${L}`
  const limit = limitG(b)

  // 2〜4行目：サマリー（数式で表と連動）
  const label = (ref: string, text: string) => {
    ws.mergeCells(ref)
    const first = ref.split(':')[0]
    Object.assign(ws.getCell(first), { value: text, font: { ...base, bold: true }, fill: fill(HEAD), border: box, alignment: { vertical: 'middle' } })
  }
  label('A2:B2', '合計重量(g)')
  cell(ws, 2, 3, has ? f(`G${T}`, s.total) : 0, { fmt: '#,##0"g"', bold: true, align: 'right' })
  label('D2:F2', '合計重量(kg)')
  cell(ws, 2, 7, f('C2/1000', s.total / 1000), { fmt: '0.00"kg"', bold: true })
  label('A3:B3', '目標上限(kg)')
  cell(ws, 3, 3, limit ? limit / 1000 : '制限なし', { fmt: '0.0#"kg"', bold: true, align: 'right', bg: 'FFF2CC' })
  label('D3:F3', '上限に対する割合')
  cell(ws, 3, 7, f('IF(ISNUMBER(C3),C2/(C3*1000),"—")', s.ratio ?? '—'), { fmt: '0%', bold: true })
  label('A4:B4', '準備済み')
  cell(ws, 4, 3, has ? f(`COUNTIF(${range('A')},"☑")&" / "&COUNTA(${range('C')})`, `${s.packed} / ${s.count}`) : '0 / 0', { align: 'right' })
  label('D4:F4', '「必須」だけの重量(g)')
  cell(ws, 4, 7, has ? f(`SUMIF(${range('D')},"必須",${range('G')})`, s.mustOnly) : 0, { fmt: '#,##0' })
  Object.assign(ws.getCell('H2'), { value: `作成日：${today}`, font: { ...base, size: 9, color: { argb: 'FF595959' } } })
  Object.assign(ws.getCell('H3'), { value: '重量・数量を変えると合計も再計算', font: { ...base, size: 9, color: { argb: 'FF595959' } } })

  cols.forEach((c, i) =>
    Object.assign(ws.getCell(HEAD_ROW, i + 1), {
      value: c.h,
      font: { ...base, bold: true },
      fill: fill(HEAD),
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: box,
    }),
  )
  ws.getRow(HEAD_ROW).height = 22

  let n = F
  for (const g of groups) {
    for (const it of g.items) {
      cell(ws, n, 1, it.checked ? '☑' : '□', { align: 'center', size: 13 })
      cell(ws, n, 2, g.cat.label, { align: 'left', bg: g.cat.bg })
      cell(ws, n, 3, itemLabel(it), { align: 'left', bold: it.must })
      cell(ws, n, 4, it.must ? '必須' : 'あると便利', { align: 'center' })
      cell(ws, n, 5, num(it.grams, 0, 1_000_000), { fmt: '#,##0' })
      cell(ws, n, 6, itemQty(it), { fmt: '0', align: 'center' })
      cell(ws, n, 7, f(`E${n}*F${n}`, itemGrams(it)), { fmt: '#,##0' })
      cell(ws, n, 8, it.note.trim(), { align: 'left' })
      const lines = Math.max(1, Math.ceil(itemLabel(it).length / 15), Math.ceil(it.note.trim().length / 12))
      ws.getRow(n).height = Math.max(20, lines * 15 + 4)
      n++
    }
  }

  // 合計行
  for (let c = 1; c <= 8; c++) cell(ws, T, c, null, { bg: TOTAL })
  ws.mergeCells(`A${T}:F${T}`)
  cell(ws, T, 1, '合計', { align: 'center', bold: true, bg: TOTAL })
  cell(ws, T, 7, has ? f(`SUM(${range('G')})`, s.total) : 0, { fmt: '#,##0', bold: true, bg: TOTAL })
  cell(ws, T, 8, has ? f(`TEXT(G${T}/1000,"0.00")&" kg"`, `${(s.total / 1000).toFixed(2)} kg`) : '0.00 kg', { bold: true, bg: TOTAL, align: 'left' })
  ws.getRow(T).height = 22

  // カテゴリ別小計
  const C0 = T + 2
  ;['カテゴリ', '小計重量(g)', '構成比'].forEach((h, i) => {
    const col = [2, 5, 7][i]
    if (i === 0) ws.mergeCells(`B${C0}:D${C0}`)
    if (i === 1) ws.mergeCells(`E${C0}:F${C0}`)
    cell(ws, C0, col, h, { bold: true, bg: HEAD, align: 'center' })
  })
  CATEGORIES.forEach((c, i) => {
    const r = C0 + 1 + i
    const sub = s.cats[i]
    ws.mergeCells(`B${r}:D${r}`)
    ws.mergeCells(`E${r}:F${r}`)
    cell(ws, r, 2, `${c.label}（${sub.count}品）`, { align: 'left', bg: c.bg })
    cell(ws, r, 5, has ? f(`SUMIF(${range('B')},"${c.label}",${range('G')})`, sub.grams) : 0, { fmt: '#,##0' })
    cell(ws, r, 7, f(`IF($G$${T}>0,E${r}/$G$${T},0)`, sub.share), { fmt: '0.0%' })
  })
}

export async function buildPackingXlsx(ExcelJS: ExcelJSModule, bags: Bag[], today: string): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'みんなのミニツール集'
  wb.calcProperties.fullCalcOnLoad = true
  const used = new Set<string>()
  bags.forEach((b, i) => addBagSheet(wb, b, i, sheetName(bagLabel(b, i), used), today))
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}
