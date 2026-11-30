/**
 * 'YYYY-MM-DD' 形式の日付文字列を扱うユーティリティ（他ツールでも再利用可）。
 * 内部では UTC で計算するため、端末のタイムゾーンや夏時間の影響を受けない。
 */

const DAY_MS = 86_400_000
export const WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'] as const

const pad = (n: number) => String(n).padStart(2, '0')

export function isValidISO(s: string | null | undefined): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  if (y < 1900 || y > 2200) return false
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export function toMs(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

export function fromMs(ms: number): string {
  const d = new Date(ms)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

export const addDays = (iso: string, n: number) => fromMs(toMs(iso) + n * DAY_MS)
export const diffDays = (from: string, to: string) => Math.round((toMs(to) - toMs(from)) / DAY_MS)
/** 0=日 … 6=土 */
export const weekday = (iso: string) => new Date(toMs(iso)).getUTCDay()
export const ymd = (iso: string) => iso.split('-').map(Number) as [number, number, number]
export const makeISO = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()

/** 端末のローカル時刻での今日 */
export function todayISO(): string {
  const d = new Date()
  return makeISO(d.getFullYear(), d.getMonth() + 1, d.getDate())
}

/**
 * 日本語表記。wide=true で全角かっこ「2026年12月7日（月）」、false で半角「2026年12月7日(月)」
 */
export function formatJa(iso: string, wide = false): string {
  const [y, m, d] = ymd(iso)
  const w = WEEKDAYS_JA[weekday(iso)]
  return wide ? `${y}年${m}月${d}日（${w}）` : `${y}年${m}月${d}日(${w})`
}

/** 「12/7(月)」形式 */
export function formatShort(iso: string): string {
  const [, m, d] = ymd(iso)
  return `${m}/${d}(${WEEKDAYS_JA[weekday(iso)]})`
}
