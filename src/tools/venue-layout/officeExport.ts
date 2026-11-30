/**
 * レイアウト計算結果 → Office 図形データ（OfficeDrawing）への変換。
 * ※ Node での検証スクリプトからも読めるよう、ここでは型のみ import する。
 */
import type { OfficeDrawing, OfficeShape, SheetRow } from '../../lib/officeShapes'
import type { LayoutParams, LayoutResult } from './calc'

/** A4縦（余白20mm）の本文幅・高さに収まるよう縮尺を決める */
const MAX_W_MM = 170
const MAX_H_MM = 215
const M = { left: 13, top: 13, right: 11, bottom: 9 }

const C = {
  room: '#334155',
  front: '#FEF3C7',
  frontStroke: '#F59E0B',
  frontText: '#92400E',
  desk: '#E7D3B0',
  deskStroke: '#A16207',
  chair: '#5EEAD4',
  chairStroke: '#0F766E',
  dim: '#64748B',
  margin: '#CBD5E1',
}

const fmt = (m: number) => `${Number(m.toFixed(2))}m`

export function toOfficeDrawing(p: LayoutParams, r: LayoutResult, layoutName: string): OfficeDrawing {
  const s = Math.min((MAX_W_MM - M.left - M.right) / p.roomW, (MAX_H_MM - M.top - M.bottom) / p.roomD)
  const W = p.roomW * s
  const D = p.roomD * s
  const ox = M.left
  const oy = M.top
  const X = (m: number) => ox + m * s
  const Y = (m: number) => oy + m * s
  const front = Math.min(p.frontSpace, p.roomD) * s
  const shapes: OfficeShape[] = []

  shapes.push({ kind: 'rect', name: '部屋', x: ox, y: oy, w: W, h: D, fill: '#FFFFFF', stroke: C.room, strokePt: 1.5 })

  const aisle = p.aisle * s
  if (aisle * 2 < W && p.aisle + p.frontSpace < p.roomD) {
    shapes.push({
      kind: 'rect', name: '壁際余白（目安）',
      x: ox + aisle, y: oy + front, w: W - aisle * 2, h: D - front - aisle,
      stroke: C.margin, strokePt: 0.5, dash: true,
    })
  }

  if (front > 0) {
    const sizePt = Math.min(10, front / 0.5)
    shapes.push({
      kind: 'rect', name: '前方スペース', x: ox, y: oy, w: W, h: front,
      fill: C.front, stroke: C.frontStroke, strokePt: 0.5,
      text: sizePt >= 5 ? { text: '前方（演台・スクリーン）', sizePt, color: C.frontText, bold: true } : undefined,
    })
  }

  r.desks.forEach((d, i) =>
    shapes.push({ kind: 'rect', name: `机 ${i + 1}`, x: X(d.x), y: Y(d.y), w: d.w * s, h: d.h * s, fill: C.desk, stroke: C.deskStroke, strokePt: 0.5 }),
  )
  r.chairs.forEach((c, i) =>
    shapes.push({ kind: 'rect', name: `椅子 ${i + 1}`, round: true, x: X(c.x), y: Y(c.y), w: c.w * s, h: c.h * s, fill: C.chair, stroke: C.chairStroke, strokePt: 0.5 }),
  )

  // 寸法線
  const line = (name: string, x1: number, y1: number, x2: number, y2: number) =>
    shapes.push({ kind: 'line', name, x1, y1, x2, y2, color: C.dim, widthPt: 0.75 })
  const label = (name: string, x: number, y: number, w: number, h: number, text: string, vertical = false, sizePt = 9) =>
    shapes.push({ kind: 'rect', name, x, y, w, h, text: { text, sizePt, color: C.dim, vertical } })
  const t = 1.5

  line('寸法線（幅）', ox, oy - 5, ox + W, oy - 5)
  line('寸法線（幅）端', ox, oy - 5 - t, ox, oy - 5 + t)
  line('寸法線（幅）端', ox + W, oy - 5 - t, ox + W, oy - 5 + t)
  label('寸法（幅）', ox, oy - 12, W, 5.5, `幅 ${fmt(p.roomW)}`)

  line('寸法線（奥行）', ox - 5, oy, ox - 5, oy + D)
  line('寸法線（奥行）端', ox - 5 - t, oy, ox - 5 + t, oy)
  line('寸法線（奥行）端', ox - 5 - t, oy + D, ox - 5 + t, oy + D)
  label('寸法（奥行）', ox - 12.5, oy, 5.5, D, `奥行 ${fmt(p.roomD)}`, true)

  if (front > 0) {
    const fx = ox + W + 4
    line('寸法線（前方）', fx, oy, fx, oy + front)
    line('寸法線（前方）端', fx - t, oy, fx + t, oy)
    line('寸法線（前方）端', fx - t, oy + front, fx + t, oy + front)
    label('寸法（前方）', fx + 1, oy, 5.5, front, fmt(p.frontSpace), true, Math.min(8, Math.max(5, front / 1.2)))
  }

  label(
    '凡例',
    ox, oy + D + 2, W, 5,
    `${layoutName} ／ ${r.requested !== null ? `指定 ${r.requested}人・最大 ${r.maxCapacity}人 ／ ` : ''}机 ${r.deskCount}台 ／ 椅子 ${r.chairCount}脚 ／ 点線＝壁際余白 ${fmt(p.aisle)}（縮尺 1:${Math.round(1000 / s)}）`,
    false, 7.5,
  )

  return { name: 'レイアウト図', width: M.left + W + M.right, height: M.top + D + M.bottom, shapes }
}

/** Excel のセルに書き出す条件・結果の表 */
export function toSheetRows(p: LayoutParams, r: LayoutResult, layoutName: string): SheetRow[] {
  const round2 = (v: number) => Math.round(v * 100) / 100
  const rows: SheetRow[] = [
    ['会場レイアウト', layoutName],
    ['部屋の幅 (m)', p.roomW],
    ['部屋の奥行 (m)', p.roomD],
    ['面積 (㎡)', round2(p.roomW * p.roomD)],
  ]
  if (p.layout !== 'theater') {
    rows.push(['長机サイズ (cm)', `${Math.round(p.deskW * 100)}×${Math.round(p.deskD * 100)}`], ['1卓あたりの人数', p.seatsPerDesk])
  }
  rows.push(
    ['前方スペース (m)', p.frontSpace],
    ['壁際・通路幅 (m)', p.aisle],
    ['配置モード', r.requested !== null ? '参加人数を指定して配置' : '最大収容人数で配置'],
    ...(r.requested !== null
      ? ([
          ['指定人数 (人)', r.requested],
          ['最大収容人数 (人)', r.maxCapacity],
          ['配置人数 (人)', r.capacity],
          ...(r.overBy > 0 ? [['判定', `${r.overBy}人オーバー（最大${r.maxCapacity}人分を配置）`]] : []),
        ] as SheetRow[])
      : ([['最大収容人数 (人)', r.maxCapacity]] as SheetRow[])),
    ['必要な机 (台)', r.deskCount],
    ['必要な椅子 (脚)', r.chairCount],
    ['1人あたり面積 (㎡)', r.areaPerPerson ? round2(r.areaPerPerson) : '-'],
  )
  return rows
}
