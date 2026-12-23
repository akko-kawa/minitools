/** 休館日カレンダーの設定と日付の判定（UI非依存） */
import { addDays, daysInMonth, makeISO, todayISO, weekday, ymd } from '../../lib/isoDate'
import { holidayName } from '../../lib/jpHolidays'
import { formatWareki, formatWarekiYM } from '../../lib/wareki'

/** 休みの種類。open は「開館」（個別設定で休みを取り消すときに使う） */
export const REST_TYPES = ['closed', 'off', 'other'] as const
export type RestType = (typeof REST_TYPES)[number]
export type DayType = RestType | 'open'

export interface RestStyle {
  /** マスに入れる文字（空なら色だけ） */
  text: string
  /** 背景色 '#RRGGBB' */
  bg: string
  /** 文字色 '#RRGGBB' */
  color: string
}

/** 曜日ごとの定休。weeks は 1〜5（第n）。毎週なら [1,2,3,4,5] */
export interface WeeklyRule {
  weeks: number[]
  type: RestType
}

/** 定休日が祝日と重なったとき：close=そのまま休み / shift=開館して翌平日に振替 / open=開館（振替なし） */
export type OnHoliday = 'close' | 'shift' | 'open'

export interface Settings {
  year: number
  month: number
  /** 出力する月数 */
  count: number
  weekStart: 0 | 1
  wareki: boolean
  title: string
  facility: string
  room: string
  author: string
  showDate: boolean
  /** 1日の区分（午前・午後・夜間など） */
  slots: string[]
  /** 0=日 … 6=土 */
  weekly: WeeklyRule[]
  onHoliday: OnHoliday
  /** 祝日の扱い（open=ふつうの日） */
  holiday: DayType
  newYear: boolean
  /** 年末年始：12月◯日〜1月◯日 */
  nyFrom: number
  nyTo: number
  styles: Record<RestType, RestStyle>
  /** each=区分ごとに文字を入れる / merge=縦に結合して1つ */
  textMode: 'each' | 'merge'
  /** 土日・祝日の日付を色分けする */
  weekendColor: boolean
  /** 祝日名を日付の横に入れる */
  showHolidayName: boolean
  overrides: Record<string, DayType>
}

export const ALL_WEEKS = [1, 2, 3, 4, 5]
export const MAX_SLOTS = 6
export const DEFAULT_TITLE = '施設利用予定表'
export const COUNTS = [1, 2, 3, 6, 12] as const

export const BG_COLORS = [
  { value: '#FFFFFF', name: '白（色なし）' },
  { value: '#D9D9D9', name: '灰色' },
  { value: '#F4CCCC', name: '赤' },
  { value: '#FCE5CD', name: 'オレンジ' },
  { value: '#FFF2CC', name: '黄色' },
  { value: '#D9EAD3', name: '緑' },
  { value: '#C9DAF8', name: '青' },
  { value: '#D9D2E9', name: '紫' },
]
export const TEXT_COLORS = [
  { value: '#1E293B', name: '黒' },
  { value: '#C00000', name: '赤' },
  { value: '#1F5FBF', name: '青' },
  { value: '#6B7280', name: '灰色' },
]

export const SUN_COLOR = '#C00000'
export const SAT_COLOR = '#1F5FBF'

export function defaultSettings(): Settings {
  // 来月分を作ることが多いので、初期値は翌月
  const [y, m] = ymd(todayISO())
  return {
    year: m === 12 ? y + 1 : y,
    month: m === 12 ? 1 : m + 1,
    count: 1,
    weekStart: 0,
    wareki: true,
    title: '',
    facility: '',
    room: '',
    author: '',
    showDate: true,
    slots: ['午前', '午後', '夜間'],
    weekly: [0, 1, 2, 3, 4, 5, 6].map((w) => ({ weeks: w === 1 ? [...ALL_WEEKS] : [], type: 'closed' })),
    onHoliday: 'shift',
    holiday: 'open',
    newYear: true,
    nyFrom: 29,
    nyTo: 3,
    styles: {
      closed: { text: '休館', bg: '#D9D9D9', color: '#1E293B' },
      off: { text: '休み', bg: '#F4CCCC', color: '#C00000' },
      other: { text: '点検日', bg: '#FFF2CC', color: '#1E293B' },
    },
    textMode: 'each',
    weekendColor: true,
    showHolidayName: true,
    overrides: {},
  }
}

export const titleOf = (s: Settings) => s.title.trim() || DEFAULT_TITLE

/** 出力する年月の一覧 */
export const monthsOf = (s: Settings): [number, number][] =>
  Array.from({ length: s.count }, (_, i) => {
    const n = s.year * 12 + (s.month - 1) + i
    return [Math.floor(n / 12), (n % 12) + 1]
  })

export const monthLabel = (s: Settings, y: number, m: number) => (s.wareki ? formatWarekiYM(y, m) : `${y}年${m}月`)

export function outputDateLabel(s: Settings, iso = todayISO()): string {
  const [y, m, d] = ymd(iso)
  return `出力日：${s.wareki ? formatWareki(iso) : `${y}年${m}月${d}日`}`
}

/** 表の左上に出す行（未入力の項目は出さない） */
export function infoLines(s: Settings, y: number, m: number): [string, string][] {
  const rows: [string, string][] = []
  if (s.facility.trim()) rows.push(['館', s.facility.trim()])
  if (s.room.trim()) rows.push(['施設', s.room.trim()])
  rows.push(['利用月', monthLabel(s, y, m)])
  return rows
}

/** 表の右上に出す行 */
export function metaLines(s: Settings): string[] {
  const rows: string[] = []
  if (s.showDate) rows.push(outputDateLabel(s))
  if (s.author.trim()) rows.push(`作成者：${s.author.trim()}`)
  return rows
}

/** 区分名（空欄は除く。全部空なら空欄1行） */
export function slotsOf(s: Settings): string[] {
  const a = s.slots.map((x) => x.trim()).filter(Boolean)
  return a.length ? a : ['']
}

export const weekdayOrder = (s: Settings) => [0, 1, 2, 3, 4, 5, 6].map((i) => (i + s.weekStart) % 7)

/** その月を週ごとに並べる（4〜6行。月の外は null） */
export function monthWeeks(y: number, m: number, weekStart: 0 | 1): (string | null)[][] {
  const lead = (weekday(makeISO(y, m, 1)) - weekStart + 7) % 7
  const last = daysInMonth(y, m)
  const rows = Math.ceil((lead + last) / 7)
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: 7 }, (_, c) => {
      const d = r * 7 + c - lead + 1
      return d >= 1 && d <= last ? makeISO(y, m, d) : null
    }),
  )
}

function inNewYear(iso: string, s: Settings): boolean {
  if (!s.newYear) return false
  const [, m, d] = ymd(iso)
  return (m === 12 && d >= s.nyFrom) || (m === 1 && d <= s.nyTo)
}

/** 曜日ルールだけで見た定休（祝日は考えない） */
function weeklyType(iso: string, s: Settings): RestType | null {
  const r = s.weekly[weekday(iso)]
  const nth = Math.ceil(ymd(iso)[2] / 7)
  return r.weeks.includes(nth) ? r.type : null
}

/** 祝日も休みにする設定のときは、振替・開館の指定は使わない */
export const holidayRuleActive = (s: Settings) => s.holiday === 'open'

/** 振替休館を置ける日か（祝日・土日・定休日・年末年始でない日） */
function canTakeShift(iso: string, s: Settings): boolean {
  const w = weekday(iso)
  return w !== 0 && w !== 6 && !holidayName(iso) && !weeklyType(iso, s) && !inNewYear(iso, s)
}

/** 個別設定を除いた、ルールによる判定 */
export function autoType(iso: string, s: Settings): DayType {
  if (inNewYear(iso, s)) return 'closed'
  const weekly = weeklyType(iso, s)
  const isHoliday = !!holidayName(iso)
  if (weekly) {
    if (!isHoliday || !holidayRuleActive(s) || s.onHoliday === 'close') return weekly
    return 'open'
  }
  if (isHoliday) return s.holiday
  if (holidayRuleActive(s) && s.onHoliday === 'shift' && canTakeShift(iso, s)) {
    // 直前の「振替を置けない日」の並びの中に、祝日と重なった定休日があれば、この日に振り替える
    for (let p = addDays(iso, -1), i = 0; i < 14 && !canTakeShift(p, s); p = addDays(p, -1), i++) {
      const t = weeklyType(p, s)
      if (t && holidayName(p) && !inNewYear(p, s)) return t
    }
  }
  return 'open'
}

export const dayType = (iso: string, s: Settings): DayType => s.overrides[iso] ?? autoType(iso, s)

/** 日付に type を設定する。ルールどおりなら個別設定を消し、同じ種類をもう一度塗ったらルールに戻す */
export function paint(iso: string, type: DayType, s: Settings): Settings['overrides'] {
  const next = { ...s.overrides }
  if (next[iso] === type || autoType(iso, s) === type) delete next[iso]
  else next[iso] = type
  return next
}

export function countRest(s: Settings, y: number, m: number): Record<DayType, number> {
  const c: Record<DayType, number> = { open: 0, closed: 0, off: 0, other: 0 }
  for (let d = 1; d <= daysInMonth(y, m); d++) c[dayType(makeISO(y, m, d), s)]++
  return c
}

/** 日付・見出しの文字色 */
export function dateColor(iso: string, s: Settings): string | undefined {
  if (!s.weekendColor) return undefined
  if (weekday(iso) === 0 || holidayName(iso)) return SUN_COLOR
  return weekday(iso) === 6 ? SAT_COLOR : undefined
}
export const weekdayColor = (w: number, s: Settings) =>
  !s.weekendColor ? undefined : w === 0 ? SUN_COLOR : w === 6 ? SAT_COLOR : undefined

/**
 * A4横1枚に収める行の高さ（pt）。Excel と印刷プレビューで共通に使う。
 * 印刷できる高さから見出しなどを引き、残りを週の数で割る。
 */
export function rowHeights(infoCount: number, weeks: number, slots: number) {
  const title = 28
  const info = 17
  const head = 20
  const date = 17
  const rest = 520 - title - info * infoCount - head
  const slot = Math.min(90, Math.max(12, Math.floor(((rest / weeks - date) / slots) * 10) / 10))
  // 区分が多いと1枚分の高さ（約520pt）を超えるので、印刷時の縮小率も返す（Excel は「1ページに収める」で縮む）
  const total = title + info * infoCount + head + weeks * (date + slot * slots)
  return { title, info, head, date, slot, scale: Math.min(1, 520 / total) }
}
