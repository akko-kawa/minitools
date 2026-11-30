/**
 * 日本の祝日判定（@holiday-jp/holiday_jp のラッパー。オフラインで動作）。
 * 日付は 'YYYY-MM-DD' 文字列で渡す。
 */
import holiday_jp from '@holiday-jp/holiday_jp'
import { ymd } from './isoDate'

const HOLIDAYS = holiday_jp.holidays as unknown as Record<string, { name: string }>

/** 祝日データの収録範囲 */
export const HOLIDAY_DATA_RANGE = { from: 1970, to: 2050 } as const

/** 祝日（振替休日・国民の休日を含む）なら名前を返す */
export function holidayName(iso: string): string | undefined {
  const name = HOLIDAYS[iso]?.name
  // データ上「休日」となっているのは祝日にはさまれた平日（国民の休日）
  return name === '休日' ? '国民の休日' : name
}

/** 年末年始（12/29〜1/3） */
export const isNewYearPeriod = (iso: string) => {
  const [, m, d] = ymd(iso)
  return (m === 12 && d >= 29) || (m === 1 && d <= 3)
}

/** 夏季休暇（8/13〜8/15） */
export const isSummerPeriod = (iso: string) => {
  const [, m, d] = ymd(iso)
  return m === 8 && d >= 13 && d <= 15
}

export const isOutOfHolidayRange = (iso: string) => {
  const y = ymd(iso)[0]
  return y < HOLIDAY_DATA_RANGE.from || y > HOLIDAY_DATA_RANGE.to
}
