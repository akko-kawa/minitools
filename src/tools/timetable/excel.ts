/**
 * 進行表の Excel 生成（exceljs。呼び出し側で動的 import したモジュールを渡す）。
 * 開始・終了時刻は数式（開始＝前行の終了、終了＝開始＋TIME(0,所要,0)）で出力し、Excel上で所要時間を変えても連動する。
 */
import type * as ExcelJSTypes from 'exceljs'
import { computeTimes, dateLabel, type Timetable } from './model'

type ExcelJSModule = typeof ExcelJSTypes

const FONT = '游ゴシック'
const thin = { style: 'thin' as const, color: { argb: 'FF7F7F7F' } }
const box = { top: thin, left: thin, bottom: thin, right: thin }
const fill = (hex: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: `FF${hex}` } })
const KIND_FILL = { break: 'FFF2CC', prep: 'EDEDED' } as const
const HEAD_ROW = 5
const FIRST = HEAD_ROW + 1

/** 0時からの分 → Excel の時刻シリアル（1日＝1） */
const serial = (min: number) => min / 1440
const pad = (n: number) => String(n).padStart(2, '0')
const hm = (min: number) => `${pad(Math.floor((min % 1440) / 60))}:${pad(min % 60)}`

export async function buildTimetableXlsx(ExcelJS: ExcelJSModule, t: Timetable): Promise<ArrayBuffer> {
  const { rows, startMin, endMin, total } = computeTimes(t)
  const wb = new ExcelJS.Workbook()
  wb.creator = 'みんなのミニツール集'
  wb.calcProperties.fullCalcOnLoad = true
  const ws = wb.addWorksheet('進行表', {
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
  const base = { name: FONT, size: 10.5 }
  const cols = [
    { h: 'No', w: 5 },
    { h: '開始', w: 8 },
    { h: '終了', w: 8 },
    { h: '所要(分)', w: 8 },
    { h: 'プログラム内容', w: 34 },
    { h: '担当', w: 14 },
    { h: '備考・準備物', w: 30 },
  ]
  cols.forEach((c, i) => (ws.getColumn(i + 1).width = c.w))
  const last = FIRST + Math.max(rows.length, 1) - 1

  // 1〜3行目：タイトル・開催日・時間（時間は数式で表の内容と連動）
  ws.mergeCells('A1:G1')
  Object.assign(ws.getCell('A1'), { value: t.title.trim() || '進行表', font: { ...base, size: 16, bold: true }, alignment: { vertical: 'middle' } })
  ws.getRow(1).height = 28
  ws.mergeCells('A2:G2')
  Object.assign(ws.getCell('A2'), {
    value: [dateLabel(t) && `開催日：${dateLabel(t)}`, t.venue.trim() && `会場：${t.venue.trim()}`].filter(Boolean).join('　') || ' ',
    font: { ...base, size: 11 },
  })
  ws.mergeCells('A3:G3')
  Object.assign(ws.getCell('A3'), {
    value: rows.length
      ? {
          formula: `"時間："&TEXT(B${FIRST},"hh:mm")&"〜"&TEXT(C${last},"hh:mm")&"（合計"&SUM(D${FIRST}:D${last})&"分）"`,
          result: `時間：${hm(startMin)}〜${hm(endMin)}（合計${total}分）`,
        }
      : '時間：—',
    font: { ...base, size: 11, bold: true },
  })
  // 4行目：凡例
  Object.assign(ws.getCell('E4'), { value: '■ 休憩・換気', font: { ...base, size: 9, color: { argb: 'FFBF8F00' } } })
  Object.assign(ws.getCell('F4'), { value: '■ 準備・転換', font: { ...base, size: 9, color: { argb: 'FF7F7F7F' } } })

  // 5行目：見出し
  cols.forEach((c, i) =>
    Object.assign(ws.getCell(HEAD_ROW, i + 1), {
      value: c.h,
      font: { ...base, bold: true },
      fill: fill('D9E1F2'),
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: box,
    }),
  )
  ws.getRow(HEAD_ROW).height = 22

  rows.forEach((r, i) => {
    const n = FIRST + i
    const row = ws.getRow(n)
    const start = i === 0 ? serial(r.startMin) : { formula: `C${n - 1}`, result: serial(r.startMin) }
    const values = [
      i + 1,
      start,
      { formula: `B${n}+TIME(0,D${n},0)`, result: serial(r.endMin) },
      r.minutes,
      r.title,
      r.owner,
      r.note,
    ]
    values.forEach((v, c) => {
      Object.assign(row.getCell(c + 1), {
        value: v,
        font: { ...base, bold: c === 4 && r.kind === 'main' },
        numFmt: c === 1 || c === 2 ? 'hh:mm' : undefined,
        alignment: { horizontal: c <= 3 ? 'center' : 'left', vertical: 'middle', wrapText: c >= 4 },
        border: box,
        ...(r.kind !== 'main' ? { fill: fill(KIND_FILL[r.kind]) } : {}),
      })
    })
    // 折り返しを考慮した行の高さ（日本語1文字≒全角として概算）
    const lines = Math.max(1, Math.ceil(r.title.length / 17), Math.ceil(r.note.length / 15), Math.ceil(r.owner.length / 7))
    row.height = Math.max(20, lines * 16 + 4)
  })

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}
