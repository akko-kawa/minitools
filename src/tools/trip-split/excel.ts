/**
 * 精算書の Excel 生成（exceljs。呼び出し側で動的 import したモジュールを渡す）。
 * シート1「支出明細」：明細ごとの各メンバー負担額を数式（金額×比率÷比率計）で出力。
 * シート2「精算結果」：メンバー別収支（SUM / SUMIF）、最小回数の送金リスト、カテゴリ別小計。
 */
import type * as ExcelJSTypes from 'exceljs'
import { CATEGORIES, amountOf, catOf, eventLabel, expenseLabel, payerOf, roundingOf, settle, sharesOf, targetsOf, type TripEvent } from './model'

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
const INPUT = 'FFF2CC'
const S1 = '支出明細'
const S2 = '精算結果'
const YEN = '#,##0'
const f = (formula: string, result: number | string): V => ({ formula, result }) as V

function colL(n: number): string {
  let s = ''
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}

function cell(ws: Worksheet, r: number, c: number, value: V, opt: { fmt?: string; align?: 'left' | 'center' | 'right'; bold?: boolean; bg?: string; size?: number; wrap?: boolean } = {}) {
  Object.assign(ws.getCell(r, c), {
    value,
    font: { ...base, bold: !!opt.bold, size: opt.size ?? base.size },
    numFmt: opt.fmt,
    alignment: { horizontal: opt.align ?? (typeof value === 'string' ? 'left' : 'right'), vertical: 'middle', wrapText: opt.wrap ?? opt.align === 'left' },
    border: box,
    ...(opt.bg ? { fill: fill(opt.bg) } : {}),
  })
}

function sheet(wb: ExcelJSTypes.Workbook, name: string, orientation: 'portrait' | 'landscape', headRow: number) {
  return wb.addWorksheet(name, {
    views: [{ state: 'frozen', ySplit: headRow, showGridLines: false }],
    pageSetup: {
      paperSize: 9,
      orientation,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      printTitlesRow: `${headRow}:${headRow}`,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
    },
    headerFooter: { oddFooter: '&C&P / &N' },
  })
}

function title(ws: Worksheet, lastCol: string, text: string, sub: string) {
  ws.mergeCells(`A1:${lastCol}1`)
  Object.assign(ws.getCell('A1'), { value: text, font: { ...base, size: 15, bold: true }, alignment: { vertical: 'middle' } })
  ws.getRow(1).height = 26
  ws.mergeCells(`A2:${lastCol}2`)
  Object.assign(ws.getCell('A2'), { value: sub, font: { ...base, size: 9.5, color: { argb: 'FF595959' } } })
}

const note = (ws: Worksheet, r: number, c: number, text: string) => Object.assign(ws.getCell(r, c), { value: text, font: { ...base, size: 9, color: { argb: 'FF595959' } } })

export async function buildTripXlsx(ExcelJS: ExcelJSModule, ev: TripEvent, index: number, today: string): Promise<ArrayBuffer> {
  const s = settle(ev)
  const wb = new ExcelJS.Workbook()
  wb.creator = 'みんなのミニツール集'
  wb.calcProperties.fullCalcOnLoad = true
  const name = eventLabel(ev, index)
  const members = ev.members
  const label = (id: string) => s.labels.get(id) ?? ''

  // ── シート1：支出明細 ──
  const W = 4
  const H = 5
  const M0 = 8 // 最初のメンバー列（H）
  const lastCol = colL(M0 + members.length - 1)
  const ws1 = sheet(wb, S1, 'landscape', H)
  title(ws1, lastCol, `${name}　支出明細`, `作成日：${today}　各メンバーの負担額 ＝ 金額 × 負担比率 ÷ 比率計（黄色のセルを書き換えると再計算されます）`)
  const cols = [
    { h: 'No', w: 5 },
    { h: '項目名', w: 24 },
    { h: 'カテゴリ', w: 14 },
    { h: '金額(円)', w: 11 },
    { h: '支払った人', w: 13 },
    { h: 'メモ', w: 18 },
    { h: '比率計', w: 8 },
    ...members.map((m) => ({ h: label(m.id), w: 11 })),
  ]
  cols.forEach((c, i) => {
    ws1.getColumn(i + 1).width = c.w
    cell(ws1, H, i + 1, c.h, { bold: true, bg: HEAD, align: 'center', wrap: true })
  })
  ws1.getRow(H).height = 30
  ws1.mergeCells(`A${W}:G${W}`)
  cell(ws1, W, 1, '負担比率（傾斜係数）→', { bold: true, align: 'right', bg: HEAD })
  members.forEach((_m, i) => cell(ws1, W, M0 + i, s.balances[i].weight, { fmt: '0.0#', bg: INPUT, align: 'center', bold: true }))

  const F = H + 1
  ev.expenses.forEach((e, k) => {
    const r = F + k
    const { ids, mode } = targetsOf(ev, e)
    const shares = sharesOf(ev, e)
    const amt = amountOf(e)
    cell(ws1, r, 1, k + 1, { align: 'center' })
    cell(ws1, r, 2, expenseLabel(e), { align: 'left' })
    cell(ws1, r, 3, catOf(e.cat).label, { align: 'left', bg: catOf(e.cat).bg })
    cell(ws1, r, 4, amt, { fmt: YEN, bg: INPUT })
    cell(ws1, r, 5, label(payerOf(ev, e)?.id ?? ''), { align: 'center' })
    cell(ws1, r, 6, e.note.trim(), { align: 'left' })
    const idx = ids.map((id) => members.findIndex((m) => m.id === id)).filter((i) => i >= 0)
    const denom =
      mode === 'weight'
        ? f(idx.map((i) => `${colL(M0 + i)}$${W}`).join('+'), idx.reduce((a, i) => a + s.balances[i].weight, 0))
        : idx.length
    cell(ws1, r, 7, denom, { fmt: '0.0#', align: 'center' })
    members.forEach((m, i) => {
      const c = M0 + i
      if (!idx.includes(i)) return cell(ws1, r, c, '—', { align: 'center', bg: 'F2F2F2' })
      const formula = mode === 'weight' ? `IFERROR($D${r}*${colL(c)}$${W}/$G${r},0)` : `IFERROR($D${r}/$G${r},0)`
      cell(ws1, r, c, f(formula, shares.get(m.id) ?? 0), { fmt: YEN })
    })
    ws1.getRow(r).height = 20
  })
  const T = F + ev.expenses.length
  const has = ev.expenses.length > 0
  const L = T - 1
  for (let c = 1; c <= M0 + members.length - 1; c++) cell(ws1, T, c, null, { bg: TOTAL })
  ws1.mergeCells(`A${T}:C${T}`)
  cell(ws1, T, 1, '合計', { align: 'center', bold: true, bg: TOTAL })
  cell(ws1, T, 4, has ? f(`SUM(D${F}:D${L})`, s.total) : 0, { fmt: YEN, bold: true, bg: TOTAL })
  members.forEach((_m, i) => {
    const c = colL(M0 + i)
    cell(ws1, T, M0 + i, has ? f(`SUM(${c}${F}:${c}${L})`, s.balances[i].owed) : 0, { fmt: YEN, bold: true, bg: TOTAL })
  })
  ws1.getRow(T).height = 22
  note(ws1, T + 2, 2, '※「—」はその明細の負担対象外。比率計が0（全員が比率0）の明細や対象者のいない明細は、アプリと同じく均等割り／立替者の自己負担として出力しています。')

  // ── シート2：精算結果 ──
  const H2 = 9
  const ws2 = sheet(wb, S2, 'portrait', H2)
  title(ws2, 'F', `${name}　精算書`, `作成日：${today}　端数処理：${roundingOf(ev.rounding).label}`)
  ;[22, 12, 14, 14, 16, 12].forEach((w, i) => (ws2.getColumn(i + 1).width = w))
  const kv = (r: number, k: string, v: V, fmt = YEN) => {
    cell(ws2, r, 1, k, { bold: true, bg: HEAD })
    ws2.mergeCells(`B${r}:C${r}`)
    cell(ws2, r, 2, v, { fmt, bold: true })
  }
  kv(4, '支出合計（円）', f(`'${S1}'!D${T}`, s.total))
  kv(5, '目標予算（円）', s.budget ?? '未設定')
  ws2.getCell('B5').fill = fill(INPUT)
  kv(6, '残り予算（円）', f(`IF(ISNUMBER(B5),B5-B4,"—")`, s.remaining ?? '—'), '#,##0;[Red]-#,##0')
  kv(7, '1人あたり平均（円）', f(members.length > 1 ? `B4/${members.length}` : 'B4', members.length ? s.total / members.length : 0))
  note(ws2, 4, 4, `メンバー ${members.length}人`)

  ;['メンバー', '負担比率', '本来の負担額', '立替額', '差額（＋受取/−支払）'].forEach((h, i) => cell(ws2, H2, i + 1, h, { bold: true, bg: HEAD, align: 'center', wrap: true }))
  ws2.getRow(H2).height = 30
  const range = (c: string) => `'${S1}'!$${c}$${F}:$${c}$${Math.max(L, F)}`
  members.forEach((_m, i) => {
    const r = H2 + 1 + i
    const b = s.balances[i]
    const mc = colL(M0 + i)
    cell(ws2, r, 1, b.label, { align: 'left', bold: true })
    cell(ws2, r, 2, f(`'${S1}'!${mc}$${W}`, b.weight), { fmt: '0.0#', align: 'center' })
    cell(ws2, r, 3, f(`'${S1}'!${mc}${T}`, b.owed), { fmt: YEN })
    cell(ws2, r, 4, has ? f(`SUMIF(${range('E')},A${r},${range('D')})`, b.paid) : 0, { fmt: YEN })
    cell(ws2, r, 5, f(`D${r}-C${r}`, b.diff), { fmt: '+#,##0;[Red]-#,##0;0', bold: true })
  })

  // 送金リスト（最小回数）
  let r = H2 + members.length + 2
  ws2.mergeCells(`A${r}:F${r}`)
  Object.assign(ws2.getCell(`A${r}`), { value: s.personal ? '個人予算管理モード（メンバー1人）のため精算はありません' : `精算リスト（最小 ${s.transfers.length} 回の送金）`, font: { ...base, size: 12, bold: true } })
  r++
  if (!s.personal) {
    ;['支払う人', '', '受け取る人', '金額（円）', 'ぴったり精算（円）', '精算完了'].forEach((h, i) => cell(ws2, r, i + 1, h, { bold: true, bg: 'FCE4D6', align: 'center' }))
    r++
    if (!s.transfers.length) {
      ws2.mergeCells(`A${r}:F${r}`)
      cell(ws2, r, 1, '精算の必要はありません', { align: 'center' })
      r++
    }
    for (const t of s.transfers) {
      cell(ws2, r, 1, t.from, { align: 'left', bold: true })
      cell(ws2, r, 2, '→', { align: 'center' })
      cell(ws2, r, 3, t.to, { align: 'left', bold: true })
      cell(ws2, r, 4, t.amount, { fmt: YEN, bold: true })
      cell(ws2, r, 5, Math.round(t.exact * 100) / 100, { fmt: '#,##0' })
      cell(ws2, r, 6, ev.settled.includes(t.key) ? '☑' : '□', { align: 'center', size: 13 })
      ws2.getRow(r).height = 20
      r++
    }
    if (s.adjust !== 0) note(ws2, r++, 1, `※端数処理による調整：送金合計がぴったり精算より ${s.adjust > 0 ? '+' : '−'}${Math.abs(Math.round(s.adjust)).toLocaleString('ja-JP')}円`)
    if (s.dropped) note(ws2, r++, 1, `※端数処理で0円になった送金 ${s.dropped}件は省略しています`)
    note(ws2, r++, 1, '※送金リストは作成時点の内容です（明細を書き換えても自動では変わりません）。')
  }

  // カテゴリ別
  r++
  ;['カテゴリ', '小計（円）', '構成比'].forEach((h, i) => cell(ws2, r, i + 1, h, { bold: true, bg: HEAD, align: 'center' }))
  r++
  CATEGORIES.forEach((c, i) => {
    cell(ws2, r, 1, c.label, { align: 'left', bg: c.bg })
    cell(ws2, r, 2, has ? f(`SUMIF(${range('C')},A${r},${range('D')})`, s.cats[i].total) : 0, { fmt: YEN })
    cell(ws2, r, 3, f(`IF($B$4>0,B${r}/$B$4,0)`, s.cats[i].share), { fmt: '0.0%' })
    r++
  })

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}
