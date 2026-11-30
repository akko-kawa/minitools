import { forwardRef, memo } from 'react'
import type { Chair, LayoutParams, LayoutResult } from './calc'

/** SVG座標は cm 単位（m × 100）で描画する */
const S = 100
const r1 = (v: number) => Math.round(v * S * 10) / 10

const COLORS = {
  roomFill: '#ffffff',
  roomStroke: '#334155',
  front: '#fef3c7',
  frontStroke: '#f59e0b',
  frontText: '#92400e',
  desk: '#e7d3b0',
  deskStroke: '#a16207',
  chair: '#5eead4',
  chairStroke: '#0f766e',
  chairBack: '#0f766e',
  dim: '#64748b',
  margin: '#cbd5e1',
}

interface Props {
  params: LayoutParams
  result: LayoutResult
}

function ChairShape({ c, back }: { c: Chair; back: boolean }) {
  const x = r1(c.x)
  const y = r1(c.y)
  const w = r1(c.w)
  const h = r1(c.h)
  const t = h * 0.22
  let backRect: { x: number; y: number; w: number; h: number } | null = null
  if (back) {
    if (c.facing === 'up') backRect = { x, y: y + h - t, w, h: t }
    else if (c.facing === 'down') backRect = { x, y, w, h: t }
    else if (c.facing === 'left') backRect = { x: x + w - t, y, w: t, h }
    else backRect = { x, y, w: t, h }
  }
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={6} fill={COLORS.chair} stroke={COLORS.chairStroke} strokeWidth={1.5} />
      {backRect && <rect {...{ x: backRect.x, y: backRect.y, width: backRect.w, height: backRect.h }} rx={3} fill={COLORS.chairBack} />}
    </g>
  )
}

const LayoutDiagram = forwardRef<SVGSVGElement, Props>(function LayoutDiagram({ params: p, result }, ref) {
  const W = r1(p.roomW)
  const D = r1(p.roomD)
  const base = Math.max(W, D)
  const font = Math.max(10, base * 0.024)
  const pad = font * 4.2
  const stroke = Math.max(2, base * 0.004)
  const dimOff = font * 1.8
  const tick = font * 0.5
  const fmt = (m: number) => `${Number(m.toFixed(2))}m`
  // 大量の椅子は背もたれを省略して軽量化
  const showBack = result.chairs.length <= 3000

  const front = r1(Math.min(p.frontSpace, p.roomD))
  const aisle = r1(p.aisle)

  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`${-pad} ${-pad} ${W + pad * 2} ${D + pad * 2}`}
      width="100%"
      role="img"
      aria-label={`部屋 ${fmt(p.roomW)} × ${fmt(p.roomD)} のレイアウト図`}
      style={{ display: 'block', maxHeight: '75vh' }}
      fontFamily='"Hiragino Sans","Noto Sans JP","Yu Gothic",Meiryo,sans-serif'
    >
      <rect x={-pad} y={-pad} width={W + pad * 2} height={D + pad * 2} fill="#f8fafc" />

      {/* 部屋 */}
      <rect x={0} y={0} width={W} height={D} fill={COLORS.roomFill} />

      {/* 壁際余白（目安線） */}
      {aisle * 2 < W && aisle < D && (
        <rect
          x={aisle}
          y={front}
          width={W - aisle * 2}
          height={Math.max(0, D - front - aisle)}
          fill="none"
          stroke={COLORS.margin}
          strokeWidth={stroke * 0.5}
          strokeDasharray={`${font * 0.6} ${font * 0.4}`}
        />
      )}

      {/* 前方スペース */}
      {front > 0 && (
        <g>
          <rect x={0} y={0} width={W} height={front} fill={COLORS.front} stroke={COLORS.frontStroke} strokeWidth={stroke * 0.5} />
          <text x={W / 2} y={front / 2} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(font, front * 0.4)} fill={COLORS.frontText} fontWeight="bold">
            前方（演台・スクリーン）
          </text>
        </g>
      )}

      {/* 机 */}
      {result.desks.map((d, i) => (
        <rect key={`d${i}`} x={r1(d.x)} y={r1(d.y)} width={r1(d.w)} height={r1(d.h)} fill={COLORS.desk} stroke={COLORS.deskStroke} strokeWidth={1.5} />
      ))}

      {/* 椅子 */}
      {result.chairs.map((c, i) => (
        <ChairShape key={`c${i}`} c={c} back={showBack} />
      ))}

      {/* 部屋の枠（最前面） */}
      <rect x={0} y={0} width={W} height={D} fill="none" stroke={COLORS.roomStroke} strokeWidth={stroke} />

      {/* 寸法線：幅（上） */}
      <g stroke={COLORS.dim} strokeWidth={stroke * 0.5} fill="none">
        <line x1={0} y1={-dimOff} x2={W} y2={-dimOff} />
        <line x1={0} y1={-dimOff - tick} x2={0} y2={-dimOff + tick} />
        <line x1={W} y1={-dimOff - tick} x2={W} y2={-dimOff + tick} />
        {/* 奥行（左） */}
        <line x1={-dimOff} y1={0} x2={-dimOff} y2={D} />
        <line x1={-dimOff - tick} y1={0} x2={-dimOff + tick} y2={0} />
        <line x1={-dimOff - tick} y1={D} x2={-dimOff + tick} y2={D} />
        {/* 前方スペース（右） */}
        {front > 0 && (
          <>
            <line x1={W + dimOff} y1={0} x2={W + dimOff} y2={front} />
            <line x1={W + dimOff - tick} y1={0} x2={W + dimOff + tick} y2={0} />
            <line x1={W + dimOff - tick} y1={front} x2={W + dimOff + tick} y2={front} />
          </>
        )}
      </g>
      <g fill={COLORS.dim} fontSize={font} textAnchor="middle">
        <text x={W / 2} y={-dimOff - font * 0.5}>
          幅 {fmt(p.roomW)}
        </text>
        <text x={-dimOff - font * 0.5} y={D / 2} transform={`rotate(-90 ${-dimOff - font * 0.5} ${D / 2})`}>
          奥行 {fmt(p.roomD)}
        </text>
        {front > 0 && (
          <text
            x={W + dimOff + font * 0.5}
            y={front / 2}
            transform={`rotate(90 ${W + dimOff + font * 0.5} ${front / 2})`}
            fontSize={Math.min(font * 0.85, Math.max(front * 0.5, font * 0.5))}
          >
            {fmt(p.frontSpace)}
          </text>
        )}
        <text x={W / 2} y={D + font * 1.6} fontSize={font * 0.8}>
          {result.requested !== null && `指定 ${result.requested}人・最大 ${result.maxCapacity}人 ／ `}机 {result.deskCount}台 ／ 椅子 {result.chairCount}脚 ／ 点線＝壁際余白 {fmt(p.aisle)}
        </text>
      </g>
    </svg>
  )
})

export default memo(LayoutDiagram)
