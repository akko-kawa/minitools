import {
  BILLS,
  COINS,
  DENOMINATION_LABEL,
  addCounts,
  breakdown,
  cashText,
  cashTotal,
  emptyCounts,
  type CashCounts,
  type Denomination,
} from '../../lib/cash'

export const MAX_ROWS = 40
export const MAX_AMOUNT = 1_000_000
export const MAX_COUNT = 99

/** 学年の区分。amount は初期の目安（インテージ「2026年お年玉調査」の最多金額帯の上限） */
export const GRADES = [
  { id: 'preschool', label: '未就学児', amount: '1000' },
  { id: 'lower', label: '小学1〜3年', amount: '3000' },
  { id: 'upper', label: '小学4〜6年', amount: '5000' },
  { id: 'junior', label: '中学生', amount: '5000' },
  { id: 'high', label: '高校生', amount: '10000' },
  { id: 'college', label: '大学生など', amount: '10000' },
] as const

export type GradeId = (typeof GRADES)[number]['id']
export type Kind = GradeId | 'other'
export type Rules = Record<GradeId, string>

export const KINDS: { id: Kind; label: string }[] = [...GRADES.map(({ id, label }) => ({ id, label })), { id: 'other', label: 'その他' }]
export const kindLabel = (k: Kind) => KINDS.find((x) => x.id === k)?.label ?? ''

/** 包み方＝使う中でいちばん大きいお札 */
export type Wrap = '10000' | '5000' | '1000'
export const WRAPS: { value: Wrap; label: string }[] = [
  { value: '10000', label: '枚数を少なく' },
  { value: '5000', label: '5千円札まで' },
  { value: '1000', label: '千円札だけ' },
]

export interface Row {
  id: string
  name: string
  kind: Kind
  /** null なら学年ごとの金額を使う。文字列なら個別に指定した金額 */
  amount: string | null
  count: string
  wrap: Wrap
}

export type Spare = 0 | 1 | 2

export interface State {
  rows: Row[]
  rules: Rules
  spare: Spare
}

export const newId = () => Math.random().toString(36).slice(2, 10)

export const defaultRules = (): Rules => Object.fromEntries(GRADES.map((g) => [g.id, g.amount])) as Rules

export const newRow = (p: Partial<Row> = {}): Row => ({ id: newId(), name: '', kind: 'lower', amount: null, count: '1', wrap: '10000', ...p })

export const initialState = (): State => ({
  rows: [newRow({ kind: 'preschool' }), newRow({ kind: 'lower' }), newRow({ kind: 'junior' })],
  rules: defaultRules(),
  spare: 0,
})

const toInt = (v: string, max: number): number => {
  const n = Math.floor(Number(v))
  return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0
}

/** 入力欄に出す金額 */
export const shownAmount = (row: Row, rules: Rules): string => row.amount ?? (row.kind === 'other' ? '' : rules[row.kind])

export interface Line {
  id: string
  label: string
  kind: Kind
  amount: number
  count: number
  subtotal: number
  /** 1人分の中身 */
  each: CashCounts
}

export interface Result {
  lines: Line[]
  people: number
  total: number
  /** 渡す分 */
  need: CashCounts
  /** 渡す分＋予備 */
  prepare: CashCounts
  prepareTotal: number
  billCount: number
}

export function calculate(s: State): Result {
  const lines = s.rows.map((row, i): Line => {
    const amount = toInt(shownAmount(row, s.rules), MAX_AMOUNT)
    const count = toInt(row.count, MAX_COUNT)
    return {
      id: row.id,
      label: row.name.trim() || `${i + 1}. ${kindLabel(row.kind)}`,
      kind: row.kind,
      amount,
      count,
      subtotal: amount * count,
      each: breakdown(amount, Number(row.wrap) as Denomination),
    }
  })
  const need = lines.reduce((acc, l) => addCounts(acc, l.each, l.count), emptyCounts())
  const prepare = { ...need }
  for (const b of BILLS) if (need[b] > 0) prepare[b] += s.spare
  return {
    lines,
    people: lines.reduce((a, l) => a + (l.amount > 0 ? l.count : 0), 0),
    total: lines.reduce((a, l) => a + l.subtotal, 0),
    need,
    prepare,
    prepareTotal: cashTotal(prepare),
    billCount: BILLS.reduce((a, b) => a + prepare[b], 0),
  }
}

export const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`

/** 銀行へ持っていく・家族に送るためのメモ */
export function memoText(r: Result, spare: Spare, withLines: boolean): string {
  const out = [
    '【お年玉 両替メモ】',
    ...BILLS.filter((b) => r.prepare[b] > 0).map((b) => `${DENOMINATION_LABEL[b]}（新札） ${r.prepare[b]}枚`),
    ...COINS.filter((c) => r.prepare[c] > 0).map((c) => `${DENOMINATION_LABEL[c]} ${r.prepare[c]}枚`),
    `新札 合計${r.billCount}枚／用意する金額 ${yen(r.prepareTotal)}`,
  ]
  if (spare > 0) out.push(`（お札は予備を各${spare}枚含む。渡す総額は${yen(r.total)}）`)
  if (withLines) {
    out.push('', '【渡す相手】')
    for (const l of r.lines) {
      if (!l.subtotal) continue
      out.push(`・${l.label} ${yen(l.amount)}${l.count > 1 ? `×${l.count}人` : ''}（${cashText(l.each)}）`)
    }
  }
  return out.join('\n')
}

/** 端末に保存する形。名前は個人情報になりうるため保存しない */
export const toSaved = (s: State) => ({ ...s, rows: s.rows.map(({ kind, amount, count, wrap }) => ({ kind, amount, count, wrap })) })

/** 保存データの検証。壊れていれば null */
export function fromSaved(raw: unknown): State | null {
  if (typeof raw !== 'object' || raw === null) return null
  const o = raw as Record<string, unknown>
  if (!Array.isArray(o.rows)) return null
  const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v.slice(0, 12) : fallback)
  const rows = o.rows.slice(0, MAX_ROWS).flatMap((x: unknown): Row[] => {
    if (typeof x !== 'object' || x === null) return []
    const r = x as Record<string, unknown>
    const kind = KINDS.find((k) => k.id === r.kind)?.id
    if (!kind) return []
    return [
      newRow({
        kind,
        amount: typeof r.amount === 'string' ? r.amount.slice(0, 12) : null,
        count: str(r.count, '1'),
        wrap: WRAPS.find((w) => w.value === r.wrap)?.value ?? '10000',
      }),
    ]
  })
  const saved = (typeof o.rules === 'object' && o.rules !== null ? o.rules : {}) as Record<string, unknown>
  const rules = Object.fromEntries(GRADES.map((g) => [g.id, str(saved[g.id], g.amount)])) as Rules
  return { rows, rules, spare: o.spare === 1 || o.spare === 2 ? o.spare : 0 }
}
