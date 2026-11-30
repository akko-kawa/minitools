/**
 * 班分け結果の Excel 生成（exceljs）。呼び出し側で動的 import したモジュールを渡す。
 * シート1「班分け」：班ごとの表を2列に並べた A4縦の印刷用レイアウト
 * シート2「名簿一覧」：名簿順に班・リーダーを並べた一覧（フィルター付き）
 */
import type * as ExcelJSTypes from 'exceljs'
import type { Member } from './grouping'

type ExcelJSModule = typeof ExcelJSTypes

export interface GroupExcelData {
  title: string
  names: string[]
  members: Member[]
  groups: number[][]
  leaders: (number | null)[]
}

const FONT = '游ゴシック'
const thin = { style: 'thin' as const, color: { argb: 'FF7F7F7F' } }
const box = { top: thin, left: thin, bottom: thin, right: thin }
const fill = (hex: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: `FF${hex}` } })
const GROUP_FILL = 'CCE8E4' // 班名（ティール系）
const HEAD_FILL = 'E7E6E6' // 見出し
const ROW_H = 18
/** A4縦1ページに入るおおよその行数（ROW_H 基準） */
const ROWS_PER_PAGE = 44

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`
}

export async function buildGroupXlsx(ExcelJS: ExcelJSModule, data: GroupExcelData): Promise<ArrayBuffer> {
  const { members, groups, leaders, names } = data
  const title = data.title.trim() || '班分け名簿'
  const total = groups.reduce((a, g) => a + g.length, 0)
  const wb = new ExcelJS.Workbook()
  wb.creator = 'みんなのミニツール集'
  const base = { name: FONT, size: 10.5 }

  // ───── シート1：班分け ─────
  const ws = wb.addWorksheet('班分け', {
    views: [{ showGridLines: false }],
    pageSetup: {
      paperSize: 9,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
    },
    headerFooter: { oddFooter: '&C&P / &N' },
  })
  // A〜D：左の班、E：すき間、F〜I：右の班
  const widths = [5, 18, 12, 14, 2.5, 5, 18, 12, 14]
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w))

  ws.mergeCells('A1:I1')
  Object.assign(ws.getCell('A1'), { value: title, font: { ...base, size: 16, bold: true }, alignment: { vertical: 'middle' } })
  ws.getRow(1).height = 28
  ws.mergeCells('A2:I2')
  Object.assign(ws.getCell('A2'), {
    value: `作成日：${today()}　総人数：${total}名　班数：${groups.length}班${leaders.some((l) => l !== null) ? '　★＝リーダー' : ''}`,
    font: { ...base, size: 10, color: { argb: 'FF555555' } },
  })

  const writeGroup = (gi: number, row: number, col: number) => {
    const g = groups[gi]
    ws.mergeCells(row, col, row, col + 3)
    Object.assign(ws.getCell(row, col), {
      value: `${names[gi]}（${g.length}名）`,
      font: { ...base, size: 12, bold: true },
      fill: fill(GROUP_FILL),
      alignment: { vertical: 'middle', indent: 1 },
      border: box,
    })
    ;['No', '氏名', '属性', '備考'].forEach((h, i) =>
      Object.assign(ws.getCell(row + 1, col + i), {
        value: h,
        font: { ...base, bold: true },
        fill: fill(HEAD_FILL),
        alignment: { horizontal: 'center', vertical: 'middle' },
        border: box,
      }),
    )
    g.forEach((id, i) => {
      const m = members[id]
      const r = row + 2 + i
      const cells = [i + 1, `${leaders[gi] === id ? '★ ' : ''}${m.name}`, m.attr, '']
      cells.forEach((v, c) =>
        Object.assign(ws.getCell(r, col + c), {
          value: v,
          font: { ...base, bold: c === 1 && leaders[gi] === id },
          alignment: { horizontal: c === 0 ? 'center' : 'left', vertical: 'middle', shrinkToFit: c > 0 },
          border: box,
        }),
      )
    })
  }

  let row = 4
  let rowInPage = 3
  for (let gi = 0; gi < groups.length; gi += 2) {
    const blockRows = 2 + Math.max(groups[gi].length, groups[gi + 1]?.length ?? 0)
    // 班の表がページの途中で切れないよう改ページを入れる
    if (rowInPage + blockRows > ROWS_PER_PAGE && rowInPage > 0) {
      ws.getRow(row - 1).addPageBreak()
      rowInPage = 0
    }
    writeGroup(gi, row, 1)
    if (gi + 1 < groups.length) writeGroup(gi + 1, row, 6)
    for (let r = row; r < row + blockRows; r++) ws.getRow(r).height = r === row ? 22 : ROW_H
    row += blockRows + 1
    rowInPage += blockRows + 1
  }
  ws.pageSetup.printArea = `A1:I${row - 2}`

  // ───── シート2：名簿一覧 ─────
  const list = wb.addWorksheet('名簿一覧', {
    views: [{ state: 'frozen', ySplit: 1 }],
    pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '1:1' },
  })
  list.columns = [
    { header: 'No', key: 'no', width: 6 },
    { header: '氏名', key: 'name', width: 20 },
    { header: '属性', key: 'attr', width: 14 },
    { header: '班', key: 'group', width: 12 },
    { header: 'リーダー', key: 'leader', width: 9 },
    { header: '備考', key: 'note', width: 20 },
  ]
  const groupOf = new Map<number, number>()
  groups.forEach((g, gi) => g.forEach((id) => groupOf.set(id, gi)))
  members.forEach((m) => {
    const gi = groupOf.get(m.id)
    list.addRow({ no: m.id + 1, name: m.name, attr: m.attr, group: gi === undefined ? '' : names[gi], leader: gi !== undefined && leaders[gi] === m.id ? '★' : '', note: '' })
  })
  list.eachRow((r, i) => {
    r.height = ROW_H
    r.eachCell({ includeEmpty: true }, (c, colNo) => {
      c.border = box
      c.font = { ...base, bold: i === 1 }
      c.alignment = { vertical: 'middle', horizontal: colNo === 1 || colNo >= 4 && colNo <= 5 || i === 1 ? 'center' : 'left' }
      if (i === 1) c.fill = fill(HEAD_FILL)
    })
  })
  list.autoFilter = { from: 'A1', to: `F${members.length + 1}` }

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}
