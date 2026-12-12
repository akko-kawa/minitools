/** Intl.DateTimeFormat を使ったタイムゾーン計算（UI非依存）。サマータイムは自動で反映される */

export interface ZonedParts {
  y: number
  mo: number
  d: number
  h: number
  mi: number
  s: number
  /** 0=日曜 */
  wd: number
}

const WEEK_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const WEEK_JA = ['日', '月', '火', '水', '木', '金', '土']

const cache = new Map<string, Intl.DateTimeFormat>()
function formatter(tz: string): Intl.DateTimeFormat {
  let f = cache.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      weekday: 'short',
    })
    cache.set(tz, f)
  }
  return f
}

/** ある瞬間（UNIXミリ秒）の、指定タイムゾーンでの年月日時分秒 */
export function zonedParts(ms: number, tz: string): ZonedParts {
  const p: Record<string, string> = {}
  for (const { type, value } of formatter(tz).formatToParts(new Date(ms))) p[type] = value
  return {
    y: Number(p.year),
    mo: Number(p.month),
    d: Number(p.day),
    h: Number(p.hour) % 24,
    mi: Number(p.minute),
    s: Number(p.second),
    wd: Math.max(0, WEEK_EN.indexOf(p.weekday)),
  }
}

/** UTC からのずれ（分）。日本なら +540 */
export function offsetMinutes(ms: number, tz: string): number {
  const p = zonedParts(ms, tz)
  const asUtc = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s)
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000)
}

/**
 * 指定タイムゾーンの壁時計の日時 → UNIXミリ秒。
 * サマータイム切替で存在しない時刻（例：3月の 2:30）は、切替後の時刻に寄せる。
 */
export function zonedToUtc(y: number, mo: number, d: number, h: number, mi: number, tz: string): number {
  const local = Date.UTC(y, mo - 1, d, h, mi)
  // 前後1日のオフセットを候補にし、壁時計が一致するものを採用（重複する時刻は早い方）
  const before = offsetMinutes(local - 86400000, tz)
  const after = offsetMinutes(local + 86400000, tz)
  for (const o of [before, after]) {
    const ms = local - o * 60000
    const p = zonedParts(ms, tz)
    if (Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi) === local) return ms
  }
  // 存在しない時刻：切替前のオフセットで解釈すると、切替後の時刻（2:30→3:30）になる
  return local - before * 60000
}

/** サマータイム（夏時間）中か。1月と7月のオフセットのうち大きい方なら夏時間とみなす（南半球にも対応） */
export function isDst(ms: number, tz: string): boolean {
  const y = zonedParts(ms, tz).y
  const jan = offsetMinutes(Date.UTC(y, 0, 1), tz)
  const jul = offsetMinutes(Date.UTC(y, 6, 1), tz)
  return jan !== jul && offsetMinutes(ms, tz) === Math.max(jan, jul)
}

const pad = (n: number) => String(n).padStart(2, '0')

export const ymd = (p: ZonedParts) => `${p.y}-${pad(p.mo)}-${pad(p.d)}`
export const hm = (p: ZonedParts) => `${pad(p.h)}:${pad(p.mi)}`
/** 2026/12/15(火) 10:00 */
export const fullLabel = (p: ZonedParts) => `${p.y}/${pad(p.mo)}/${pad(p.d)}(${WEEK_JA[p.wd]}) ${hm(p)}`

/** 時差（分）→「+1時間」「−14時間」「−3時間30分」 */
export function diffLabel(min: number): string {
  if (min === 0) return '時差なし'
  const sign = min > 0 ? '+' : '−'
  const a = Math.abs(min)
  const h = Math.floor(a / 60)
  const m = a % 60
  return `${sign}${h ? `${h}時間` : ''}${m ? `${m}分` : ''}`
}

/** UTC+9 / UTC−3:30 */
export function utcLabel(min: number): string {
  const sign = min >= 0 ? '+' : '−'
  const a = Math.abs(min)
  const m = a % 60
  return `UTC${sign}${Math.floor(a / 60)}${m ? `:${pad(m)}` : ''}`
}

export const isDaytime = (p: ZonedParts) => p.h >= 6 && p.h < 18
