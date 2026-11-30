/**
 * 会場レイアウト計算ロジック（UIに依存しない純粋関数）。
 * 座標系：単位 m、原点は部屋の左上（前方＝上側）。x が幅方向、y が奥行方向。
 */

export type LayoutType = 'school' | 'hollow' | 'island' | 'theater'

export interface LayoutParams {
  roomW: number
  roomD: number
  layout: LayoutType
  deskW: number
  deskD: number
  seatsPerDesk: 2 | 3
  frontSpace: number
  aisle: number
  /** 参加予定人数。null/未指定なら最大収容人数で配置 */
  target?: number | null
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/** facing = 着席者が向いている方向（背もたれはその反対側） */
export interface Chair extends Rect {
  facing: 'up' | 'down' | 'left' | 'right'
}

export interface LayoutResult {
  desks: Rect[]
  chairs: Chair[]
  /** 実際に配置した人数（＝椅子の数） */
  capacity: number
  /** この部屋・条件での最大収容人数 */
  maxCapacity: number
  /** 指定された参加人数（最大収容モードなら null） */
  requested: number | null
  /** 指定人数が最大収容を超えた人数（超えていなければ 0） */
  overBy: number
  deskCount: number
  chairCount: number
  /** 1人あたり面積（㎡）。収容0なら null */
  areaPerPerson: number | null
  warnings: string[]
}

/** 椅子の幅・奥行 */
export const CHAIR_SIZE = 0.45
/** 机の背後に確保する着席スペース（椅子＋引きしろ） */
export const SEAT_ZONE = 0.6
/** 机と椅子の隙間 */
const CHAIR_GAP = 0.08
/** スクール形式：前の机の後端から次の机の前端までの距離（着席＋通行） */
export const SCHOOL_ROW_GAP = 1.0
/** シアター形式：横の座席ピッチ・前後の列ピッチ */
export const THEATER_SEAT_PITCH = 0.5
export const THEATER_ROW_PITCH = 0.9
/** シアター形式：通路なしで並べる最大席数 */
export const THEATER_MAX_PER_BLOCK = 10
/** スクール形式：通路なしで並べる最大人数（通路から3席以内に収める） */
const SCHOOL_MAX_SEATS_PER_BLOCK = 6

const EPS = 1e-6

/**
 * 幅 avail の中に、幅 unit の要素を「最大 maxPer 個ごとに gap の通路を挟んで」できるだけ多く並べる。
 * 戻り値の offsets は先頭からの各要素の左端位置。
 */
export function packBlocks(avail: number, unit: number, maxPer: number, gap: number) {
  const width = (k: number) => k * unit + (Math.ceil(k / maxPer) - 1) * gap
  if (unit <= 0 || avail < unit - EPS) return { offsets: [] as number[], total: 0 }
  // 解析的に上限を見積もってから微調整（大きな部屋でもループを短く）
  let n = Math.max(1, Math.floor(((avail + gap) / (maxPer * unit + gap)) * maxPer))
  while (n > 0 && width(n) > avail + EPS) n--
  while (width(n + 1) <= avail + EPS) n++
  if (n === 0) return { offsets: [], total: 0 }

  const blocks = Math.ceil(n / maxPer)
  const base = Math.floor(n / blocks)
  const extra = n % blocks
  const offsets: number[] = []
  let x = 0
  for (let b = 0; b < blocks; b++) {
    const size = base + (b < extra ? 1 : 0)
    for (let i = 0; i < size; i++) {
      offsets.push(x)
      x += unit
    }
    x += gap
  }
  return { offsets, total: width(n) }
}

/** n を k 個に均等に分ける。端数は中央寄りに配る（左右対称に見えるように） */
export function distributeCentered(n: number, k: number): number[] {
  if (k <= 0) return []
  const base = Math.floor(n / k)
  const counts = new Array<number>(k).fill(base)
  const mid = (k - 1) / 2
  const order = [...counts.keys()].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b)
  for (let i = 0; i < n - base * k; i++) counts[order[i]]++
  return counts
}

/** n を k 個に均等に分ける。端数は先頭（前方）から配る */
export function distributeFront(n: number, k: number): number[] {
  if (k <= 0) return []
  const base = Math.floor(n / k)
  return Array.from({ length: k }, (_, i) => base + (i < n - base * k ? 1 : 0))
}

/** 中心座標 center に近い順に k 個のインデックスを選び、左から順に並べて返す */
function pickCentered(centers: number[], k: number, center: number): number[] {
  return [...centers.keys()]
    .sort((a, b) => {
      const d = Math.abs(centers[a] - center) - Math.abs(centers[b] - center)
      return Math.abs(d) > 1e-9 ? d : a - b // 浮動小数の誤差で左右が入れ替わらないように
    })
    .slice(0, k)
    .sort((a, b) => a - b)
}

/** 机の長辺に沿って count 脚の椅子を均等配置する */
function seatsAlongDesk(desk: Rect, count: number, side: Chair['facing']): Chair[] {
  const chairs: Chair[] = []
  const horizontal = side === 'up' || side === 'down'
  const len = horizontal ? desk.w : desk.h
  for (let i = 0; i < count; i++) {
    const c = (len * (i + 0.5)) / count - CHAIR_SIZE / 2
    if (horizontal) {
      // up: 着席者は上（前方）を向く → 椅子は机の下側
      const y = side === 'up' ? desk.y + desk.h + CHAIR_GAP : desk.y - CHAIR_GAP - CHAIR_SIZE
      chairs.push({ x: desk.x + c, y, w: CHAIR_SIZE, h: CHAIR_SIZE, facing: side })
    } else {
      // left: 着席者は左を向く → 椅子は机の右側
      const x = side === 'left' ? desk.x + desk.w + CHAIR_GAP : desk.x - CHAIR_GAP - CHAIR_SIZE
      chairs.push({ x, y: desk.y + c, w: CHAIR_SIZE, h: CHAIR_SIZE, facing: side })
    }
  }
  return chairs
}

type Placement = { desks: Rect[]; chairs: Chair[] }

/**
 * スクール形式。n 指定時は前方の列から順に埋め、最後の列は中央寄せで必要な机だけ置く。
 */
function layoutSchool(p: LayoutParams, n: number | null): Placement {
  const desks: Rect[] = []
  const chairs: Chair[] = []
  const availW = p.roomW - 2 * p.aisle
  const maxPer = Math.max(1, Math.floor(SCHOOL_MAX_SEATS_PER_BLOCK / p.seatsPerDesk))
  const { offsets, total } = packBlocks(availW, p.deskW, maxPer, p.aisle)
  const x0 = p.aisle + (availW - total) / 2
  const yLimit = p.roomD - p.aisle
  const perRow = offsets.length * p.seatsPerDesk
  const centers = offsets.map((o) => x0 + o + p.deskW / 2)

  const ys: number[] = []
  for (let y = p.frontSpace; y + p.deskD + SEAT_ZONE <= yLimit + EPS; y += p.deskD + SCHOOL_ROW_GAP) ys.push(y)
  if (perRow === 0 || ys.length === 0) return { desks, chairs }

  // 列ごとの人数：最大配置なら全列満席、人数指定なら使う列数で均等に割る（前方の列ほど多め）
  const rowsUsed = n === null ? ys.length : Math.min(ys.length, Math.ceil(n / perRow))
  const rowPeople = n === null ? ys.map(() => perRow) : distributeFront(n, rowsUsed)

  rowPeople.forEach((cnt, ri) => {
    const y = ys[ri]
    let k = Math.ceil(cnt / p.seatsPerDesk)
    // 机の台数と列の台数の偶奇が違うと中央に揃わないので、人数が足りれば1台増やして左右対称にする
    if (k < offsets.length && (offsets.length - k) % 2 === 1 && cnt >= k + 1) k++
    const idx = k >= offsets.length ? [...offsets.keys()] : pickCentered(centers, k, p.roomW / 2)
    const counts = distributeCentered(cnt, idx.length)
    idx.forEach((di, j) => {
      const desk = { x: x0 + offsets[di], y, w: p.deskW, h: p.deskD }
      desks.push(desk)
      chairs.push(...seatsAlongDesk(desk, counts[j], 'up'))
    })
  })
  return { desks, chairs }
}

/** ロの字の枠組み（上下の机数 nH・左右の机数 nV）を組み立てる */
function buildHollow(p: LayoutParams, nH: number, nV: number, n: number | null, ox0: number, oy0: number, outerW: number, outerH: number): Placement {
  const ringW = nH * p.deskW
  // 側面に机が置けない場合でも、上下の列の間に通路分の空間を確保する
  const ringH = nV > 0 ? 2 * p.deskD + nV * p.deskW : Math.min(outerH, 2 * p.deskD + p.aisle)
  const rx = ox0 + (outerW - ringW) / 2
  const ry = oy0 + (outerH - ringH) / 2

  // 端数の椅子を上下・左右に交互に割り振るため、向かい合う机をペアで並べる
  const slots: { desk: Rect; side: Chair['facing'] }[] = []
  for (let i = 0; i < nH; i++) {
    slots.push({ desk: { x: rx + i * p.deskW, y: ry, w: p.deskW, h: p.deskD }, side: 'down' })
    slots.push({ desk: { x: rx + i * p.deskW, y: ry + ringH - p.deskD, w: p.deskW, h: p.deskD }, side: 'up' })
  }
  for (let j = 0; j < nV; j++) {
    const y = ry + p.deskD + j * p.deskW
    slots.push({ desk: { x: rx, y, w: p.deskD, h: p.deskW }, side: 'right' })
    slots.push({ desk: { x: rx + ringW - p.deskD, y, w: p.deskD, h: p.deskW }, side: 'left' })
  }
  let counts: number[] = slots.map(() => p.seatsPerDesk)
  if (n !== null) {
    // 端数の椅子はロの字の中心に近い机から割り振る（左右・上下対称になりやすい）
    const cx = rx + ringW / 2
    const cy = ry + ringH / 2
    const dist = (r: Rect) => Math.hypot(r.x + r.w / 2 - cx, r.y + r.h / 2 - cy)
    const order = [...slots.keys()].sort((a, b) => dist(slots[a].desk) - dist(slots[b].desk) || a - b)
    const base = Math.floor(n / slots.length)
    counts = slots.map(() => base)
    for (let i = 0; i < n - base * slots.length; i++) counts[order[i]]++
  }
  return {
    desks: slots.map((s) => s.desk),
    chairs: slots.flatMap((s, i) => seatsAlongDesk(s.desk, counts[i], s.side)),
  }
}

/**
 * ロの字型。n 指定時は、n人が座れる最小の机数のロの字を、部屋の縦横比に近い形で組む。
 */
function layoutHollow(p: LayoutParams, n: number | null): Placement {
  const ox0 = p.aisle + SEAT_ZONE
  const ox1 = p.roomW - p.aisle - SEAT_ZONE
  const oy0 = p.frontSpace + SEAT_ZONE
  const oy1 = p.roomD - p.aisle - SEAT_ZONE
  const outerW = ox1 - ox0
  const outerH = oy1 - oy0
  const maxH = Math.floor(outerW / p.deskW + EPS)
  if (maxH < 1 || outerH < 2 * p.deskD - EPS) return { desks: [], chairs: [] }
  const maxV = Math.max(0, Math.floor((outerH - 2 * p.deskD) / p.deskW + EPS))

  let nH = maxH
  let nV = maxV
  if (n !== null) {
    const targetRatio = Math.log(outerW / Math.max(outerH, EPS))
    let best: { h: number; v: number; desks: number; ring: number; score: number } | null = null
    for (let h = 1; h <= maxH; h++) {
      for (let v = 0; v <= maxV; v++) {
        const desks = 2 * h + 2 * v
        if (desks * p.seatsPerDesk < n) continue
        // 側面がある場合、中央に空間ができるよう上下は2台以上にする
        if (v > 0 && h < 2) continue
        const ring = v > 0 ? 0 : 1 // 同じ机数なら「ロの字」になる形を優先
        const ringH = v > 0 ? 2 * p.deskD + v * p.deskW : 2 * p.deskD + p.aisle
        const score = Math.abs(Math.log((h * p.deskW) / ringH) - targetRatio)
        if (!best || desks < best.desks || (desks === best.desks && (ring < best.ring || (ring === best.ring && score < best.score)))) {
          best = { h, v, desks, ring, score }
        }
      }
    }
    if (best) {
      nH = best.h
      nV = best.v
    }
  }
  return buildHollow(p, nH, nV, n, ox0, oy0, outerW, outerH)
}

/**
 * 島型（長机2台を向かい合わせた島）。n 指定時は必要最小限の島数を、前方の列から中央寄せで並べる。
 */
function layoutIsland(p: LayoutParams, n: number | null): Placement {
  const desks: Rect[] = []
  const chairs: Chair[] = []
  const fw = p.deskW
  const fh = 2 * p.deskD + 2 * SEAT_ZONE
  const availW = p.roomW - 2 * p.aisle
  const availH = p.roomD - p.frontSpace - p.aisle
  const nx = Math.floor((availW + p.aisle) / (fw + p.aisle) + EPS)
  const ny = Math.floor((availH + p.aisle) / (fh + p.aisle) + EPS)
  if (nx < 1 || ny < 1) return { desks, chairs }

  const perIsland = 2 * p.seatsPerDesk
  const islandCount = n === null ? nx * ny : Math.min(nx * ny, Math.ceil(n / perIsland))
  const rowCount = Math.ceil(islandCount / nx)
  const rowSizes = n === null ? Array<number>(ny).fill(nx) : distributeFront(islandCount, rowCount)
  const people = n === null ? Array<number>(islandCount).fill(perIsland) : distributeFront(n, islandCount)

  // 最大配置は部屋の中で上下中央、人数指定時は前方から詰める
  const totalH = rowCount * fh + (rowCount - 1) * p.aisle
  const y0 = n === null ? p.frontSpace + (availH - totalH) / 2 : p.frontSpace

  let k = 0
  rowSizes.forEach((cols, r) => {
    const totalW = cols * fw + (cols - 1) * p.aisle
    const x0 = p.aisle + (availW - totalW) / 2
    for (let c = 0; c < cols; c++) {
      const ix = x0 + c * (fw + p.aisle)
      const iy = y0 + r * (fh + p.aisle)
      const d1 = { x: ix, y: iy + SEAT_ZONE, w: p.deskW, h: p.deskD }
      const d2 = { x: ix, y: iy + SEAT_ZONE + p.deskD, w: p.deskW, h: p.deskD }
      const m = people[k++]
      const top = Math.ceil(m / 2)
      desks.push(d1, d2)
      chairs.push(...seatsAlongDesk(d1, top, 'down'), ...seatsAlongDesk(d2, m - top, 'up'))
    }
  })
  return { desks, chairs }
}

/**
 * シアター形式。n 指定時は前方の列から順に埋め、最後の列は中央寄せ。
 */
function layoutTheater(p: LayoutParams, n: number | null): Placement {
  const chairs: Chair[] = []
  const availW = p.roomW - 2 * p.aisle
  const { offsets, total } = packBlocks(availW, THEATER_SEAT_PITCH, THEATER_MAX_PER_BLOCK, p.aisle)
  const x0 = p.aisle + (availW - total) / 2 + (THEATER_SEAT_PITCH - CHAIR_SIZE) / 2
  const centers = offsets.map((o) => x0 + o + CHAIR_SIZE / 2)
  const yLimit = p.roomD - p.aisle
  const ys: number[] = []
  for (let y = p.frontSpace; y + CHAIR_SIZE <= yLimit + EPS; y += THEATER_ROW_PITCH) ys.push(y)
  const perRow = offsets.length
  if (perRow === 0 || ys.length === 0) return { desks: [], chairs }

  // 人数指定時は使う列数で均等に割り、各列を中央寄せにする
  const rowsUsed = n === null ? ys.length : Math.min(ys.length, Math.ceil(n / perRow))
  const rowPeople = n === null ? ys.map(() => perRow) : distributeFront(n, rowsUsed)
  rowPeople.forEach((cnt, ri) => {
    const idx = cnt >= perRow ? [...offsets.keys()] : pickCentered(centers, cnt, p.roomW / 2)
    for (const i of idx) chairs.push({ x: x0 + offsets[i], y: ys[ri], w: CHAIR_SIZE, h: CHAIR_SIZE, facing: 'up' })
  })
  return { desks: [], chairs }
}

function layoutByType(p: LayoutParams, n: number | null): Placement {
  switch (p.layout) {
    case 'school':
      return layoutSchool(p, n)
    case 'hollow':
      return layoutHollow(p, n)
    case 'island':
      return layoutIsland(p, n)
    case 'theater':
      return layoutTheater(p, n)
  }
}

export function computeLayout(p: LayoutParams): LayoutResult {
  const warnings: string[] = []
  const max = layoutByType(p, null)
  const maxCapacity = max.chairs.length
  const requested = p.target != null && p.target > 0 ? Math.floor(p.target) : null
  // 指定人数が最大収容以上なら最大配置をそのまま使う
  const r = requested !== null && requested < maxCapacity ? layoutByType(p, requested) : max
  const capacity = r.chairs.length

  if (p.frontSpace >= p.roomD) warnings.push('前方スペースが部屋の奥行以上になっています。')
  if (maxCapacity === 0) warnings.push('この条件では配置できません。部屋の広さ・余白・机サイズを見直してください。')
  if (p.layout !== 'theater' && p.deskW / p.seatsPerDesk < 0.6 - EPS) {
    warnings.push(`1人あたりの机幅が${Math.round((p.deskW / p.seatsPerDesk) * 100)}cmと狭めです（目安60cm以上）。`)
  }
  if (p.aisle < 0.6) warnings.push('通路幅が60cm未満です。人がすれ違える幅（90cm程度）の確保をおすすめします。')

  return {
    desks: r.desks,
    chairs: r.chairs,
    capacity,
    maxCapacity,
    requested,
    overBy: requested !== null ? Math.max(0, requested - maxCapacity) : 0,
    deskCount: r.desks.length,
    chairCount: r.chairs.length,
    areaPerPerson: capacity > 0 ? (p.roomW * p.roomD) / capacity : null,
    warnings,
  }
}

/** 「指定人数：30人 / 最大収容：48人」形式の要約（出力用） */
export function capacitySummary(r: LayoutResult): string {
  if (r.requested === null) return `最大収容：${r.maxCapacity}人`
  const over = r.overBy > 0 ? `（${r.overBy}人オーバー）` : ''
  return `指定人数：${r.requested}人 / 最大収容：${r.maxCapacity}人${over}`
}
