/**
 * バッテリー一覧＋家電別シミュレーションの Excel 生成（exceljs。呼び出し側で動的 import したモジュールを渡す）。
 * 定格容量・実効容量・消費電力量・稼働時間・電気代はすべて数式で出力し、Excel上で値を変えても再計算される。
 */
import type * as ExcelJSTypes from 'exceljs'
import { PHONE_CHARGE_WH, batteryLabel, calcAll, deviceLabel, type PowerState } from './model'

type ExcelJSModule = typeof ExcelJSTypes
type Worksheet = ExcelJSTypes.Worksheet

const FONT = '游ゴシック'
const thin = { style: 'thin' as const, color: { argb: 'FF7F7F7F' } }
const box = { top: thin, left: thin, bottom: thin, right: thin }
const fill = (hex: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: `FF${hex}` } })
const base = { name: FONT, size: 10.5 }
const HEAD = 'D9E1F2'
const TOTAL = 'E2EFDA'
const INPUT = 'FFF2CC'
const SHEET1 = 'バッテリー一覧'
const SHEET2 = '家電シミュレーション'

function setup(wb: ExcelJSTypes.Workbook, name: string, orientation: 'portrait' | 'landscape', headRow: number): Worksheet {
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

function header(ws: Worksheet, row: number, cols: { h: string; w: number }[]) {
  cols.forEach((c, i) => {
    ws.getColumn(i + 1).width = c.w
    Object.assign(ws.getCell(row, i + 1), {
      value: c.h,
      font: { ...base, bold: true },
      fill: fill(HEAD),
      alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
      border: box,
    })
  })
  ws.getRow(row).height = 32
}

type V = ExcelJSTypes.CellValue
function cell(ws: Worksheet, r: number, c: number, value: V, opt: { fmt?: string; align?: 'left' | 'center' | 'right'; bold?: boolean; bg?: string } = {}) {
  Object.assign(ws.getCell(r, c), {
    value,
    font: { ...base, bold: !!opt.bold },
    numFmt: opt.fmt,
    alignment: { horizontal: opt.align ?? (typeof value === 'string' ? 'left' : 'right'), vertical: 'middle', wrapText: opt.align === 'left' },
    border: box,
    ...(opt.bg ? { fill: fill(opt.bg) } : {}),
  })
}

const f = (formula: string, result: number | string): V => ({ formula, result }) as V

export async function buildPowerXlsx(ExcelJS: ExcelJSModule, s: PowerState, today: string): Promise<ArrayBuffer> {
  const r = calcAll(s)
  const wb = new ExcelJS.Workbook()
  wb.creator = 'みんなのミニツール集'
  wb.calcProperties.fullCalcOnLoad = true

  // ── シート1：保有バッテリー一覧 ──
  const H1 = 4
  const ws1 = setup(wb, SHEET1, 'portrait', H1)
  title(ws1, 'I', '保有バッテリー一覧表', `作成日：${today}　実効容量 ＝ 定格容量 × 充電残量 × 変換効率（黄色のセルを書き換えると再計算されます）`)
  header(ws1, H1, [
    { h: 'No', w: 5 },
    { h: '機器名', w: 30 },
    { h: '入力形式', w: 9 },
    { h: '容量\n(mAh)', w: 10 },
    { h: '電圧\n(V)', w: 7 },
    { h: '定格容量\n(Wh)', w: 11 },
    { h: '充電残量\n(%)', w: 9 },
    { h: '変換効率\n(%)', w: 9 },
    { h: '実効容量\n(Wh)', w: 11 },
  ])
  const B1 = H1 + 1
  s.batteries.forEach((b, i) => {
    const n = B1 + i
    const c = r.batteries[i]
    const mah = b.mode === 'mah'
    cell(ws1, n, 1, i + 1, { align: 'center' })
    cell(ws1, n, 2, batteryLabel(b, i), { align: 'left' })
    cell(ws1, n, 3, mah ? 'mAh' : 'Wh', { align: 'center' })
    cell(ws1, n, 4, mah ? c.mah : null, { fmt: '#,##0', bg: mah ? INPUT : undefined })
    cell(ws1, n, 5, mah ? c.volt : null, { fmt: '0.0#', bg: mah ? INPUT : undefined })
    cell(ws1, n, 6, mah ? f(`D${n}*E${n}/1000`, c.rated) : c.rated, { fmt: '#,##0.0', bg: mah ? undefined : INPUT })
    cell(ws1, n, 7, c.soc, { fmt: '0', bg: INPUT })
    cell(ws1, n, 8, c.eff, { fmt: '0', bg: INPUT })
    cell(ws1, n, 9, f(`F${n}*G${n}/100*H${n}/100`, c.usable), { fmt: '#,##0.0', bold: true })
    ws1.getRow(n).height = 20
  })
  const T1 = B1 + s.batteries.length
  const sumRange = (col: string) => (s.batteries.length ? f(`SUM(${col}${B1}:${col}${T1 - 1})`, col === 'F' ? r.totalRated : r.totalUsable) : 0)
  for (let c = 1; c <= 9; c++) cell(ws1, T1, c, null, { bg: TOTAL })
  ws1.mergeCells(`A${T1}:E${T1}`)
  cell(ws1, T1, 1, '合計', { align: 'center', bold: true, bg: TOTAL })
  cell(ws1, T1, 6, sumRange('F'), { fmt: '#,##0.0', bold: true, bg: TOTAL })
  cell(ws1, T1, 9, sumRange('I'), { fmt: '#,##0.0', bold: true, bg: TOTAL })
  ws1.getRow(T1).height = 22
  const usableRef = `'${SHEET1}'!$I$${T1}`
  Object.assign(ws1.getCell(T1 + 2, 2), {
    value: '※ mAh 入力の場合は「mAh × 電圧(V) ÷ 1000」で Wh に換算しています。',
    font: { ...base, size: 9, color: { argb: 'FF595959' } },
  })

  // ── シート2：家電別の稼働時間・電気代 ──
  const H2 = 7
  const ws2 = setup(wb, SHEET2, 'landscape', H2)
  title(ws2, 'L', '家電別の稼働時間・電気代シミュレーション表', `作成日：${today}　連続稼働時間は「その家電だけ」を使った場合の目安です`)
  const label = (row: number, text: string) => {
    ws2.mergeCells(`A${row}:B${row}`)
    Object.assign(ws2.getCell(`A${row}`), { value: text, font: { ...base, bold: true }, fill: fill(HEAD), border: box, alignment: { vertical: 'middle' } })
  }
  label(4, '電気代単価（円/kWh）')
  cell(ws2, 4, 3, r.price, { fmt: '#,##0.0#', bg: INPUT, bold: true })
  label(5, '実際に使える電力量（Wh）')
  cell(ws2, 5, 3, f(usableRef, r.totalUsable), { fmt: '#,##0.0', bold: true })
  Object.assign(ws2.getCell('D5'), { value: `← シート「${SHEET1}」の実効容量合計`, font: { ...base, size: 9, color: { argb: 'FF595959' } } })

  header(ws2, H2, [
    { h: 'No', w: 5 },
    { h: '家電・機器名', w: 26 },
    { h: '消費電力\n(W)', w: 10 },
    { h: '台数', w: 6 },
    { h: '使用時間\n(時間/日)', w: 10 },
    { h: '1日の消費\n電力量(Wh)', w: 11 },
    { h: '連続稼働\n時間(h)', w: 10 },
    { h: '連続稼働\n(時:分)', w: 10 },
    { h: 'スマホ\n充電回数', w: 9 },
    { h: '電気代\n1時間(円)', w: 10 },
    { h: '電気代\n1日(円)', w: 10 },
    { h: '電気代\n1ヶ月(円)', w: 11 },
  ])
  const D1 = H2 + 1
  s.devices.forEach((d, i) => {
    const n = D1 + i
    const c = r.devices[i]
    cell(ws2, n, 1, i + 1, { align: 'center' })
    cell(ws2, n, 2, deviceLabel(d, i), { align: 'left' })
    cell(ws2, n, 3, c.watt, { fmt: '#,##0.#', bg: INPUT })
    cell(ws2, n, 4, c.qty, { fmt: '0', bg: INPUT, align: 'center' })
    cell(ws2, n, 5, c.hours, { fmt: '0.0#', bg: INPUT })
    cell(ws2, n, 6, f(`C${n}*D${n}*E${n}`, c.dailyWh), { fmt: '#,##0.0' })
    cell(ws2, n, 7, f(`IF(C${n}*D${n}>0,$C$5/(C${n}*D${n}),"")`, c.runtimeH ?? ''), { fmt: '#,##0.0', bold: true })
    cell(ws2, n, 8, f(`IF(G${n}="","",G${n}/24)`, c.runtimeH !== null ? c.runtimeH / 24 : ''), { fmt: '[h]:mm', align: 'center' })
    cell(ws2, n, 9, d.phone ? f(`INT($C$5/${PHONE_CHARGE_WH})`, Math.floor(c.charges ?? 0)) : '—', { fmt: '#,##0"回"', align: 'center' })
    cell(ws2, n, 10, f(`C${n}*D${n}/1000*$C$4`, c.costHour), { fmt: '#,##0.00' })
    cell(ws2, n, 11, f(`F${n}/1000*$C$4`, c.costDay), { fmt: '#,##0.0' })
    cell(ws2, n, 12, f(`K${n}*30`, c.costMonth), { fmt: '#,##0' })
    ws2.getRow(n).height = 20
  })
  const T2 = D1 + s.devices.length
  const last = T2 - 1
  const has = s.devices.length > 0
  for (let c = 1; c <= 12; c++) cell(ws2, T2, c, null, { bg: TOTAL })
  ws2.mergeCells(`A${T2}:B${T2}`)
  cell(ws2, T2, 1, '合計', { align: 'center', bold: true, bg: TOTAL })
  cell(ws2, T2, 3, has ? f(`SUMPRODUCT(C${D1}:C${last},D${D1}:D${last})`, r.totalLoad) : 0, { fmt: '#,##0', bold: true, bg: TOTAL })
  cell(ws2, T2, 6, has ? f(`SUM(F${D1}:F${last})`, r.totalDailyWh) : 0, { fmt: '#,##0.0', bold: true, bg: TOTAL })
  cell(ws2, T2, 11, has ? f(`SUM(K${D1}:K${last})`, r.costDay) : 0, { fmt: '#,##0.0', bold: true, bg: TOTAL })
  cell(ws2, T2, 12, has ? f(`SUM(L${D1}:L${last})`, r.costMonth) : 0, { fmt: '#,##0', bold: true, bg: TOTAL })
  ws2.getRow(T2).height = 22

  // 総合結果
  const S = T2 + 2
  const summary: [string, V, string][] = [
    ['毎日この使い方をした場合、何日もつか（日）', f(`IF(F${T2}>0,$C$5/F${T2},"")`, r.days ?? ''), '#,##0.0'],
    ['　同（時間）', f(`IF(F${T2}>0,$C$5/F${T2}*24,"")`, r.days !== null ? r.days * 24 : ''), '#,##0.0'],
    ['全家電を同時に使ったときの消費電力（W）', f(`C${T2}`, r.totalLoad), '#,##0'],
    ['電気代 1日の合計（円）', f(`K${T2}`, r.costDay), '#,##0.0'],
    ['電気代 1ヶ月（30日）の合計（円）', f(`L${T2}`, r.costMonth), '#,##0'],
    ['電気代 1年間（365日）の合計（円）', f(`K${T2}*365`, r.costYear), '#,##0'],
  ]
  summary.forEach(([text, value, fmt], i) => {
    const row = S + i
    ws2.mergeCells(`A${row}:E${row}`)
    Object.assign(ws2.getCell(`A${row}`), { value: text, font: { ...base, bold: true }, fill: fill(i < 2 ? 'FCE4D6' : HEAD), border: box, alignment: { vertical: 'middle' } })
    cell(ws2, row, 6, value, { fmt, bold: true })
    ws2.getRow(row).height = 20
  })
  const notes = [
    '※ 連続稼働時間 ＝ 実際に使える電力量(Wh) ÷ (消費電力(W) × 台数)。スマホ充電回数は1回あたり約12Whとして計算。',
    '※ 冷蔵庫・エアコンなどは実際にはON/OFFを繰り返すため、平均消費電力は表示値より小さくなることがあります。',
    '※ 電子レンジ・ドライヤーなど大きな電力を使う家電は、ポータブル電源の定格出力(W)以上だと使えません。',
  ]
  notes.forEach((t, i) => Object.assign(ws2.getCell(S + summary.length + 1 + i, 1), { value: t, font: { ...base, size: 9, color: { argb: 'FF595959' } } }))

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}
