/**
 * 和暦・年齢・干支の計算と、ゆるい日付パーサ（他ツールでも再利用可）。
 * 日付は 'YYYY-MM-DD' 文字列で扱う。
 */
import { daysInMonth, makeISO, ymd } from './isoDate'

export interface Era {
  name: string
  /** アルファベット略号（M/T/S/H/R） */
  abbr: string
  /** 開始日 */
  start: string
}

/**
 * 元号と開始日。
 * 明治は1868年10月23日の改元だが「明治元年1月1日」に遡って適用されたため 1868-01-01 からとする。
 * （明治5年＝1872年までは旧暦。このツールではすべて新暦の日付として扱う）
 */
export const ERAS: Era[] = [
  { name: '明治', abbr: 'M', start: '1868-01-01' },
  { name: '大正', abbr: 'T', start: '1912-07-30' },
  { name: '昭和', abbr: 'S', start: '1926-12-25' },
  { name: '平成', abbr: 'H', start: '1989-01-08' },
  { name: '令和', abbr: 'R', start: '2019-05-01' },
]

export const MIN_YEAR = 1868
const pad = (n: number) => String(n).padStart(2, '0')
const startYear = (e: Era) => Number(e.start.slice(0, 4))

export function isValidYMD(y: number, m: number, d: number): boolean {
  return Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d) && y >= 1 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m)
}

/** 元号の最終日（現在の元号は null） */
export function eraEnd(i: number): string | null {
  const next = ERAS[i + 1]
  if (!next) return null
  const [y, m, d] = ymd(next.start)
  const dt = new Date(Date.UTC(y, m - 1, d - 1))
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
}

export function eraIndexOf(iso: string): number {
  for (let i = ERAS.length - 1; i >= 0; i--) if (iso >= ERAS[i].start) return i
  return -1
}

export function toWareki(iso: string): { era: Era; year: number } | null {
  const i = eraIndexOf(iso)
  if (i < 0) return null
  return { era: ERAS[i], year: ymd(iso)[0] - startYear(ERAS[i]) + 1 }
}

export const eraYearText = (n: number) => (n === 1 ? '元' : String(n))

/** long: 令和元年5月1日 / short: R1.5.1 */
export function formatWareki(iso: string, style: 'long' | 'short' = 'long'): string {
  const w = toWareki(iso)
  if (!w) return '—'
  const [, m, d] = ymd(iso)
  return style === 'short' ? `${w.era.abbr}${w.year}.${m}.${d}` : `${w.era.name}${eraYearText(w.year)}年${m}月${d}日`
}

/** 年月の和暦（その月1日時点の元号）：平成31年4月 など */
export function formatWarekiYM(y: number, m: number): string {
  const w = toWareki(makeISO(y, m, 1))
  return w ? `${w.era.name}${eraYearText(w.year)}年${m}月` : `${y}年${m}月`
}

/** その西暦年にかかる元号の表記（改元年は2つ）：['昭和64年', '平成元年'] */
export function warekiYearLabels(year: number): { era: Era; label: string }[] {
  const from = makeISO(year, 1, 1)
  const to = makeISO(year, 12, 31)
  return ERAS.flatMap((era, i) => {
    const end = eraEnd(i) ?? '9999-12-31'
    if (era.start > to || end < from) return []
    return [{ era, label: `${era.name}${eraYearText(year - startYear(era) + 1)}年` }]
  })
}

/** 元号の期間表記：平成元年1月8日〜平成31年4月30日 */
export function eraRangeText(i: number): string {
  const end = eraEnd(i)
  return `${formatWareki(ERAS[i].start)}〜${end ? formatWareki(end) : ''}`
}

/** 満年齢（基準日が生年月日より前なら null）。誕生日の前日が終わった時点で1歳加算（2/29生まれは平年3/1） */
export function ageAt(birth: string, base: string): number | null {
  if (base < birth) return null
  const [by] = ymd(birth)
  const [ty] = ymd(base)
  return ty - by - (base.slice(5) < birth.slice(5) ? 1 : 0)
}

/** 数え年（生まれた年を1歳とし、元日ごとに1歳加算） */
export const kazoeAt = (birth: string, base: string) => ymd(base)[0] - ymd(birth)[0] + 1

const ETO = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']
const ETO_READ = ['ね', 'うし', 'とら', 'う', 'たつ', 'み', 'うま', 'ひつじ', 'さる', 'とり', 'いぬ', 'い']
const JIKKAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']
const mod = (a: number, n: number) => ((a % n) + n) % n

/** 干支（年単位。1月1日で切り替える一般的な扱い） */
export function etoOf(year: number) {
  const i = mod(year - 4, 12)
  return { shi: ETO[i], read: ETO_READ[i], kanshi: `${JIKKAN[mod(year - 4, 10)]}${ETO[i]}` }
}

// ───────── ゆるい日付パーサ ─────────

export type ParseResult = { ok: true; iso: string } | { ok: false; error: string }

const ERA_ALIASES: Record<string, string> = {
  明: '明治', 大: '大正', 昭: '昭和', 平: '平成', 令: '令和',
  M: '明治', T: '大正', S: '昭和', H: '平成', R: '令和',
}

const toIso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`

function checkWestern(y: number, m: number, d: number): ParseResult {
  if (!isValidYMD(y, m, d)) return { ok: false, error: '存在しない日付です' }
  if (y < MIN_YEAR) return { ok: false, error: '明治より前の日付には対応していません' }
  if (y > 2200) return { ok: false, error: '年が大きすぎます' }
  return { ok: true, iso: toIso(y, m, d) }
}

/**
 * 1985/5/20, 1985-05-20, 1985.5.20, 19850520, 1985年5月20日,
 * S60.5.20, S60/5/20, 昭和60年5月20日, 昭60.5.20, H元.1.8, Excelのシリアル値（31187 など）を読み取る。
 */
export function parseDateLoose(input: string): ParseResult {
  const s = input
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, '')
    .replace(/(生まれ|生)$/, '')
    .toUpperCase()
  if (!s) return { ok: false, error: '日付が空です' }

  // Excel のシリアル値（1900年1月1日＝1。60以降は 1899-12-30 起点で一致）
  let m = /^(\d{5})$/.exec(s)
  if (m) {
    const n = Number(m[1])
    const dt = new Date(Date.UTC(1899, 11, 30 + n))
    return checkWestern(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
  }
  m = /^(\d{4})(\d{2})(\d{2})$/.exec(s)
  if (m) return checkWestern(Number(m[1]), Number(m[2]), Number(m[3]))
  m = /^(\d{4})[/\-.年](\d{1,2})[/\-.月](\d{1,2})日?$/.exec(s)
  if (m) return checkWestern(Number(m[1]), Number(m[2]), Number(m[3]))

  m = /^(明治|大正|昭和|平成|令和|[明大昭平令]|[MTSHR])\.?(元|\d{1,2})[/\-.年](\d{1,2})[/\-.月](\d{1,2})日?$/.exec(s)
  if (m) {
    const eraName = ERA_ALIASES[m[1]] ?? m[1]
    const ei = ERAS.findIndex((e) => e.name === eraName)
    const n = m[2] === '元' ? 1 : Number(m[2])
    const mo = Number(m[3])
    const d = Number(m[4])
    if (n < 1) return { ok: false, error: '元号の年は1（元年）以上です' }
    const y = startYear(ERAS[ei]) + n - 1
    if (!isValidYMD(y, mo, d)) return { ok: false, error: '存在しない日付です' }
    const iso = toIso(y, mo, d)
    if (eraIndexOf(iso) !== ei) {
      return { ok: false, error: `${eraName}${eraYearText(n)}年${mo}月${d}日は存在しません（${eraName}は${eraRangeText(ei)}）` }
    }
    return { ok: true, iso }
  }
  return { ok: false, error: '日付として読み取れません' }
}
