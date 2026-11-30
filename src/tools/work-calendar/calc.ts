/**
 * 年間勤務カレンダーの計算ロジック（UI・Excel出力の両方から使う）。
 */
import { daysInMonth, makeISO, weekday } from '../../lib/isoDate'
import { holidayName, isNewYearPeriod, isSummerPeriod } from '../../lib/jpHolidays'

/** work=出勤 / legal=法定休日 / extra=法定外休日 */
export type DayType = 'work' | 'legal' | 'extra'

export const DAY_TYPE_LABEL: Record<DayType, string> = { work: '出勤', legal: '法定休日', extra: '法定外休日' }

/** 画面・Excel共通の色 */
export const COLORS = {
  legal: '#F4CCCC',
  extra: '#C9DAF8',
  work: '#FFFFFF',
  header: '#E7E6E6',
} as const

export interface WorkSettings {
  /** 対象年度（開始月が1月なら暦年） */
  fy: number
  /** 開始月 1〜12 */
  startMonth: number
  /** 空ならデフォルトのタイトル */
  title: string
  /** 部署・区分ラベル（任意） */
  dept: string
  /** 1日の所定労働時間（入力途中を許すため文字列） */
  hours: string
  /** 曜日ごとの区分（0=日 … 6=土） */
  weekdays: DayType[]
  /** 祝日の扱い */
  holiday: DayType
  /** 年末年始 12/29〜1/3 を法定外休日にする */
  newYear: boolean
  /** 夏季休暇 8/13〜8/15 を法定外休日にする */
  summer: boolean
  /** 日付ごとの個別設定（'YYYY-MM-DD' → 区分） */
  overrides: Record<string, DayType>
}

export function defaultFiscalYear(today = new Date()): number {
  return today.getMonth() + 1 >= 4 ? today.getFullYear() : today.getFullYear() - 1
}

export function defaultSettings(): WorkSettings {
  return {
    fy: defaultFiscalYear(),
    startMonth: 4,
    title: '',
    dept: '',
    hours: '8.0',
    weekdays: ['legal', 'work', 'work', 'work', 'work', 'work', 'extra'],
    holiday: 'extra',
    newYear: false,
    summer: false,
    overrides: {},
  }
}

export const defaultTitle = (s: Pick<WorkSettings, 'fy' | 'startMonth'>) =>
  s.startMonth === 1 ? `${s.fy}年 勤務カレンダー` : `${s.fy}年度 勤務カレンダー`

export const titleOf = (s: WorkSettings) => s.title.trim() || defaultTitle(s)

export function hoursOf(s: WorkSettings): number {
  const h = Number(s.hours)
  return Number.isFinite(h) && h >= 0 && h <= 24 ? h : 8
}

const RANK: Record<DayType, number> = { work: 0, extra: 1, legal: 2 }
const stronger = (a: DayType, b: DayType) => (RANK[a] >= RANK[b] ? a : b)

/** 一括ルールによる区分（複数のルールが当たる場合は 法定休日 ＞ 法定外休日 ＞ 出勤 の強い方） */
export function baseType(iso: string, s: WorkSettings): DayType {
  let t = s.weekdays[weekday(iso)]
  if (holidayName(iso)) t = stronger(t, s.holiday)
  if ((s.newYear && isNewYearPeriod(iso)) || (s.summer && isSummerPeriod(iso))) t = stronger(t, 'extra')
  return t
}

export const dayType = (iso: string, s: WorkSettings): DayType => s.overrides[iso] ?? baseType(iso, s)

/** クリック時の切り替え順：出勤 → 法定休日 → 法定外休日 → 出勤 */
export const nextType = (t: DayType): DayType => (t === 'work' ? 'legal' : t === 'legal' ? 'extra' : 'work')

/** 1日分をトグルした新しい overrides（一括ルールと同じ区分に戻ったら個別設定を消す） */
export function toggleOverride(iso: string, s: WorkSettings): Record<string, DayType> {
  const next = nextType(dayType(iso, s))
  const overrides = { ...s.overrides }
  if (next === baseType(iso, s)) delete overrides[iso]
  else overrides[iso] = next
  return overrides
}

/** 対象の12か月 [年, 月] */
export function monthsOf(s: Pick<WorkSettings, 'fy' | 'startMonth'>): [number, number][] {
  return Array.from({ length: 12 }, (_, i) => {
    const idx = s.startMonth - 1 + i
    return [s.fy + Math.floor(idx / 12), (idx % 12) + 1] as [number, number]
  })
}

/** 6週×7日の日付マトリクス（日曜始まり。空きは null） */
export function monthMatrix(y: number, m: number): (number | null)[][] {
  const lead = weekday(makeISO(y, m, 1))
  const days = daysInMonth(y, m)
  return Array.from({ length: 6 }, (_, r) =>
    Array.from({ length: 7 }, (_, c) => {
      const d = r * 7 + c - lead + 1
      return d >= 1 && d <= days ? d : null
    }),
  )
}

export interface MonthStat {
  y: number
  m: number
  days: number
  legal: number
  extra: number
  work: number
}

export interface Stats {
  months: MonthStat[]
  annual: number
  /** 1ヶ月平均所定労働日数（小数第2位で四捨五入） */
  avgDays: number
  /** 1ヶ月平均所定労働時間（年間就業日数÷12×所定労働時間 を小数第2位で四捨五入） */
  avgHours: number
  firstHalf: number
  secondHalf: number
  legalTotal: number
  extraTotal: number
}

const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100

export function computeStats(s: WorkSettings): Stats {
  const months = monthsOf(s).map(([y, m]) => {
    const days = daysInMonth(y, m)
    let legal = 0
    let extra = 0
    for (let d = 1; d <= days; d++) {
      const t = dayType(makeISO(y, m, d), s)
      if (t === 'legal') legal++
      else if (t === 'extra') extra++
    }
    return { y, m, days, legal, extra, work: days - legal - extra }
  })
  const annual = months.reduce((a, b) => a + b.work, 0)
  return {
    months,
    annual,
    avgDays: round2(annual / 12),
    avgHours: round2((annual / 12) * hoursOf(s)),
    firstHalf: months.slice(0, 6).reduce((a, b) => a + b.work, 0),
    secondHalf: months.slice(6).reduce((a, b) => a + b.work, 0),
    legalTotal: months.reduce((a, b) => a + b.legal, 0),
    extraTotal: months.reduce((a, b) => a + b.extra, 0),
  }
}

/** 2行目の要約文 */
export const summaryText = (st: Stats) =>
  `年間就業日数：${st.annual}日、１ヶ月平均所定労働日数：${st.avgDays.toFixed(2)}日、１ヶ月平均所定労働時間：${st.avgHours.toFixed(2)}時間`
