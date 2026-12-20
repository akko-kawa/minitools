/** 日本円の金種（お札・硬貨）の枚数計算。UI非依存 */

export const DENOMINATIONS = [10000, 5000, 1000, 500, 100, 50, 10, 5, 1] as const
export type Denomination = (typeof DENOMINATIONS)[number]

export const BILLS = [10000, 5000, 1000] as const satisfies readonly Denomination[]
export const COINS = [500, 100, 50, 10, 5, 1] as const satisfies readonly Denomination[]

export const DENOMINATION_LABEL: Record<Denomination, string> = {
  10000: '1万円札',
  5000: '5千円札',
  1000: '千円札',
  500: '500円玉',
  100: '100円玉',
  50: '50円玉',
  10: '10円玉',
  5: '5円玉',
  1: '1円玉',
}

/** 金種ごとの枚数 */
export type CashCounts = Record<Denomination, number>

export function emptyCounts(): CashCounts {
  return { 10000: 0, 5000: 0, 1000: 0, 500: 0, 100: 0, 50: 0, 10: 0, 5: 0, 1: 0 }
}

/**
 * 金額を、枚数がいちばん少なくなる組み合わせに分ける。
 * max を指定すると、それより大きい金種を使わない（例: max=1000 なら千円札と硬貨だけ）。
 */
export function breakdown(amount: number, max: Denomination = 10000): CashCounts {
  const counts = emptyCounts()
  let rest = Math.max(0, Math.floor(amount))
  for (const d of DENOMINATIONS) {
    if (d > max) continue
    counts[d] = Math.floor(rest / d)
    rest %= d
  }
  return counts
}

/** base に add を times 回分足した新しい枚数を返す */
export function addCounts(base: CashCounts, add: CashCounts, times = 1): CashCounts {
  const out = { ...base }
  for (const d of DENOMINATIONS) out[d] += add[d] * times
  return out
}

export function cashTotal(counts: CashCounts): number {
  return DENOMINATIONS.reduce((sum, d) => sum + d * counts[d], 0)
}

/** 例: '5千円札×1、千円札×2'。0枚の金種は省く */
export function cashText(counts: CashCounts): string {
  return DENOMINATIONS.filter((d) => counts[d] > 0)
    .map((d) => `${DENOMINATION_LABEL[d]}×${counts[d]}`)
    .join('、')
}
