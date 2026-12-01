/**
 * 遠征・旅行・オフ会の予算＆立替精算（UI非依存）。
 * 金額・比率は入力途中を壊さないよう文字列で保持し、計算時に clamp する。
 */

export type CatId = 'transport' | 'hotel' | 'ticket' | 'food' | 'goods' | 'other'

export const CATEGORIES: { id: CatId; label: string; icon: string; color: string; bg: string }[] = [
  { id: 'transport', label: '交通費', icon: '🚄', color: '#2563EB', bg: 'DDEBF7' },
  { id: 'hotel', label: '宿泊費', icon: '🏨', color: '#7C3AED', bg: 'EDE4F7' },
  { id: 'ticket', label: 'チケット・参加費', icon: '🎫', color: '#DB2777', bg: 'FBE0EE' },
  { id: 'food', label: '飲食・買い出し', icon: '🍱', color: '#EA580C', bg: 'FCE4D6' },
  { id: 'goods', label: 'グッズ・お土産', icon: '🛍️', color: '#0D9488', bg: 'D9F2EE' },
  { id: 'other', label: 'その他', icon: '📦', color: '#64748B', bg: 'E7E9EE' },
]
export const catOf = (id: CatId) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[5]

export type Rounding = '1' | '10r' | '10c' | '100r' | '100c'
export const ROUNDINGS: { value: Rounding; label: string; unit: number; ceil: boolean }[] = [
  { value: '1', label: '1円単位（ぴったり精算）', unit: 1, ceil: false },
  { value: '10r', label: '10円単位（四捨五入）', unit: 10, ceil: false },
  { value: '10c', label: '10円単位（切り上げ）', unit: 10, ceil: true },
  { value: '100r', label: '100円単位（四捨五入）', unit: 100, ceil: false },
  { value: '100c', label: '100円単位（切り上げ）', unit: 100, ceil: true },
]
export const roundingOf = (r: Rounding) => ROUNDINGS.find((x) => x.value === r) ?? ROUNDINGS[0]

export interface Member {
  id: string
  name: string
  /** 負担比率（傾斜係数）。1＝標準 */
  weight: string
}

export interface Expense {
  id: string
  name: string
  cat: CatId
  amount: string
  /** 支払った人（立替者）のメンバーID */
  payerId: string
  /** true＝全員が負担対象（後から追加したメンバーも含む） */
  all: boolean
  /** all=false のときの負担対象メンバーID */
  targets: string[]
  note: string
}

export interface TripEvent {
  id: string
  name: string
  /** 目標予算（円）。空欄＝未設定 */
  budget: string
  rounding: Rounding
  members: Member[]
  expenses: Expense[]
  /** 精算完了チェック済みの送金キー（"from>to"） */
  settled: string[]
}

export interface TripState {
  events: TripEvent[]
  activeId: string
}

export const MAX_EVENTS = 5
export const MAX_MEMBERS = 20
export const MAX_EXPENSES = 200
export const MAX_AMOUNT = 100_000_000

export const WEIGHT_PRESETS: { value: string; label: string }[] = [
  { value: '1.5', label: '1.5 多め（お酒など）' },
  { value: '1', label: '1.0 標準' },
  { value: '0.5', label: '0.5 少なめ（子ども・ノンアル）' },
  { value: '0', label: '0 負担なし（ゲスト招待）' },
]

export const newId = () => Math.random().toString(36).slice(2, 10)
export const newMember = (p: Partial<Member> = {}): Member => ({ id: newId(), name: '', weight: '1', ...p })
export const newExpense = (p: Partial<Expense> = {}): Expense => ({ id: newId(), name: '', cat: 'food', amount: '', payerId: '', all: true, targets: [], note: '', ...p })
export const newEvent = (p: Partial<TripEvent> = {}): TripEvent => ({
  id: newId(),
  name: '',
  budget: '',
  rounding: '1',
  members: [newMember({ name: '自分' })],
  expenses: [],
  settled: [],
  ...p,
})

export function num(v: string, min: number, max: number, fallback = 0): number {
  const n = parseFloat(v)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}
export const amountOf = (e: Expense) => Math.round(num(e.amount, 0, MAX_AMOUNT))
export const weightOf = (m: Member) => num(m.weight, 0, 100, 1)
export const budgetOf = (ev: TripEvent): number | null => {
  const b = Math.round(num(ev.budget, 0, MAX_AMOUNT * 10))
  return b > 0 ? b : null
}

/** 表示名（空欄は「メンバーN」、同名は (2) などを付けて一意にする） */
export function memberLabels(members: Member[]): Map<string, string> {
  const map = new Map<string, string>()
  const used = new Map<string, number>()
  members.forEach((m, i) => {
    const base = m.name.trim() || `メンバー${i + 1}`
    const n = (used.get(base) ?? 0) + 1
    used.set(base, n)
    map.set(m.id, n === 1 ? base : `${base}(${n})`)
  })
  return map
}

/** 支払った人（削除済みなら先頭メンバー） */
export const payerOf = (ev: TripEvent, e: Expense) => ev.members.find((m) => m.id === e.payerId) ?? ev.members[0]

export type ShareMode = 'weight' | 'equal' | 'payer'

/** 明細ごとの負担対象と按分方法 */
export function targetsOf(ev: TripEvent, e: Expense): { ids: string[]; mode: ShareMode } {
  const ids = e.all ? ev.members.map((m) => m.id) : ev.members.filter((m) => e.targets.includes(m.id)).map((m) => m.id)
  if (!ids.length) {
    // 対象者なし → 立替者の自己負担
    const p = payerOf(ev, e)
    return { ids: p ? [p.id] : [], mode: 'payer' }
  }
  const sumW = ids.reduce((a, id) => a + weightOf(ev.members.find((m) => m.id === id)!), 0)
  return { ids, mode: sumW > 0 ? 'weight' : 'equal' }
}

/** 明細1件の各メンバー負担額（小数のまま） */
export function sharesOf(ev: TripEvent, e: Expense): Map<string, number> {
  const amt = amountOf(e)
  const { ids, mode } = targetsOf(ev, e)
  const out = new Map<string, number>()
  const w = (id: string) => (mode === 'weight' ? weightOf(ev.members.find((m) => m.id === id)!) : 1)
  const sumW = ids.reduce((a, id) => a + w(id), 0)
  ids.forEach((id) => out.set(id, sumW > 0 ? (amt * w(id)) / sumW : 0))
  return out
}

export interface MemberBalance {
  id: string
  label: string
  weight: number
  /** 本来の負担額（1円単位、合計＝支出合計になるよう端数を配分） */
  owed: number
  /** 実際に立て替えた額 */
  paid: number
  /** 差額（＋受け取り／－支払い） */
  diff: number
}

export interface Transfer {
  key: string
  fromId: string
  toId: string
  from: string
  to: string
  /** ぴったり精算の金額 */
  exact: number
  /** 端数処理後の送金額 */
  amount: number
}

export interface CatTotal {
  id: CatId
  label: string
  icon: string
  color: string
  total: number
  count: number
  share: number
}

export interface Settlement {
  total: number
  budget: number | null
  remaining: number | null
  ratio: number | null
  personal: boolean
  balances: MemberBalance[]
  transfers: Transfer[]
  /** 端数処理による調整額（送金合計 − ぴったり精算の合計） */
  adjust: number
  /** 端数処理で0円になり省略した送金の件数 */
  dropped: number
  cats: CatTotal[]
  labels: Map<string, string>
  /** 対象者なしで立替者の自己負担として扱った明細数 */
  payerOnly: number
}

/** 合計が total と一致するよう、小数の負担額を最大剰余法で1円単位にする */
function apportion(values: number[], total: number): number[] {
  const floors = values.map((v) => Math.floor(v + 1e-9))
  let rest = total - floors.reduce((a, b) => a + b, 0)
  const order = values.map((v, i) => ({ i, frac: v - floors[i] })).sort((a, b) => b.frac - a.frac || a.i - b.i)
  for (let k = 0; rest > 0 && k < order.length; k++, rest--) floors[order[k].i]++
  return floors
}

function roundTo(v: number, r: Rounding): number {
  const { unit, ceil } = roundingOf(r)
  if (unit === 1) return v
  return (ceil ? Math.ceil(v / unit) : Math.round(v / unit)) * unit
}

export function settle(ev: TripEvent): Settlement {
  const labels = memberLabels(ev.members)
  const total = ev.expenses.reduce((a, e) => a + amountOf(e), 0)
  const budget = budgetOf(ev)
  const owedF = new Map<string, number>(ev.members.map((m) => [m.id, 0]))
  const paid = new Map<string, number>(ev.members.map((m) => [m.id, 0]))
  let payerOnly = 0
  for (const e of ev.expenses) {
    if (!ev.members.length) break
    if (targetsOf(ev, e).mode === 'payer' && amountOf(e) > 0) payerOnly++
    sharesOf(ev, e).forEach((v, id) => owedF.set(id, (owedF.get(id) ?? 0) + v))
    const p = payerOf(ev, e)
    if (p) paid.set(p.id, (paid.get(p.id) ?? 0) + amountOf(e))
  }
  const owed = apportion(
    ev.members.map((m) => owedF.get(m.id) ?? 0),
    ev.members.length ? total : 0,
  )
  const balances: MemberBalance[] = ev.members.map((m, i) => {
    const p = paid.get(m.id) ?? 0
    return { id: m.id, label: labels.get(m.id)!, weight: weightOf(m), owed: owed[i], paid: p, diff: p - owed[i] }
  })

  // 最小回数の精算：受け取りが最大の人と支払いが最大の人を順に相殺
  const bal = balances.map((b) => ({ id: b.id, v: b.diff }))
  const raw: { fromId: string; toId: string; exact: number }[] = []
  for (let guard = 0; guard < 1000; guard++) {
    const c = bal.reduce((a, b) => (b.v > a.v ? b : a), { id: '', v: 0 })
    const d = bal.reduce((a, b) => (b.v < a.v ? b : a), { id: '', v: 0 })
    if (c.v <= 0 || d.v >= 0) break
    const amt = Math.min(c.v, -d.v)
    raw.push({ fromId: d.id, toId: c.id, exact: amt })
    c.v -= amt
    d.v += amt
  }
  let dropped = 0
  const transfers: Transfer[] = []
  for (const t of raw) {
    const amount = roundTo(t.exact, ev.rounding)
    if (amount <= 0) {
      dropped++
      continue
    }
    transfers.push({ key: `${t.fromId}>${t.toId}`, ...t, from: labels.get(t.fromId)!, to: labels.get(t.toId)!, amount })
  }
  const adjust = transfers.reduce((a, t) => a + t.amount, 0) - raw.reduce((a, t) => a + t.exact, 0)

  const cats = CATEGORIES.map((c) => {
    const es = ev.expenses.filter((e) => e.cat === c.id)
    const t = es.reduce((a, e) => a + amountOf(e), 0)
    return { id: c.id, label: c.label, icon: c.icon, color: c.color, total: t, count: es.length, share: total > 0 ? t / total : 0 }
  })

  return {
    total,
    budget,
    remaining: budget === null ? null : budget - total,
    ratio: budget === null ? null : total / budget,
    personal: ev.members.length <= 1,
    balances,
    transfers,
    adjust,
    dropped,
    cats,
    labels,
    payerOnly,
  }
}

const nf = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 0 })
export const yen = (n: number) => `${nf.format(Math.round(n))}円`
export const signedYen = (n: number) => (n > 0 ? `+${yen(n)}` : n < 0 ? `−${yen(-n)}` : '±0円')
export const eventLabel = (ev: TripEvent, i: number) => ev.name.trim() || `イベント${i + 1}`
export const expenseLabel = (e: Expense) => e.name.trim() || '（項目名未入力）'

/** 負担対象の表示（「全員」または名前の列挙） */
export function targetText(ev: TripEvent, e: Expense, labels: Map<string, string>): string {
  const { ids, mode } = targetsOf(ev, e)
  if (mode === 'payer') return `${labels.get(ids[0]) ?? ''}のみ（対象者なし）`
  if (e.all || ids.length === ev.members.length) return '全員'
  return ids.map((id) => labels.get(id)).join('・')
}

/** LINE・メモアプリ用のテキスト */
export function lineText(ev: TripEvent, index: number, withDetails: boolean): string {
  const s = settle(ev)
  const L: string[] = []
  const name = eventLabel(ev, index)
  if (s.personal) {
    L.push(`【${name}】予算まとめ`)
    L.push(`支出合計：${yen(s.total)}`)
    if (s.budget !== null) L.push(`予算：${yen(s.budget)}（${s.remaining! >= 0 ? `残り ${yen(s.remaining!)}` : `${yen(-s.remaining!)} オーバー`}）`)
    L.push('', '■カテゴリ別')
    s.cats.filter((c) => c.total > 0).forEach((c) => L.push(`・${c.label}：${yen(c.total)}（${Math.round(c.share * 100)}%）`))
  } else {
    L.push(`【${name}】精算のお知らせ`)
    L.push(`合計：${yen(s.total)}（${ev.members.length}人）`)
    if (s.budget !== null) L.push(`予算：${yen(s.budget)}（${s.remaining! >= 0 ? `残り ${yen(s.remaining!)}` : `${yen(-s.remaining!)} オーバー`}）`)
    L.push('', `■精算リスト ※${roundingOf(ev.rounding).label}`)
    if (!s.transfers.length) L.push('精算の必要はありません')
    s.transfers.forEach((t) => L.push(`・${t.from} → ${t.to}：${yen(t.amount)}`))
    if (s.adjust !== 0) L.push(`※端数調整 ${signedYen(s.adjust)}（ぴったり精算との差）`)
    L.push('', '■メンバー別（負担額／立替額）')
    s.balances.forEach((b) => L.push(`・${b.label}：${yen(b.owed)}／${yen(b.paid)}（${signedYen(b.diff)}）`))
  }
  if (withDetails) {
    L.push('', '■支出明細')
    if (!ev.expenses.length) L.push('（なし）')
    ev.expenses.forEach((e) => {
      const who = s.personal ? '' : `／${s.labels.get(payerOf(ev, e)?.id ?? '') ?? ''}立替・${targetText(ev, e, s.labels)}`
      L.push(`・${expenseLabel(e)} ${yen(amountOf(e))}（${catOf(e.cat).label}${who}）${e.note.trim() ? ` ${e.note.trim()}` : ''}`)
    })
  }
  return L.join('\n')
}

/** localStorage から読み込んだ値を検証・整形 */
export function sanitize(raw: unknown): TripState | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (!Array.isArray(o.events) || !o.events.length) return null
  const str = (v: unknown, d: string, max = 20) => (typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' ? String(v) : d)
  const catIds = CATEGORIES.map((c) => c.id) as string[]
  const rIds = ROUNDINGS.map((r) => r.value) as string[]
  const events = o.events.slice(0, MAX_EVENTS).map((x): TripEvent => {
    const ev = (x ?? {}) as Record<string, unknown>
    const members = (Array.isArray(ev.members) ? ev.members : []).slice(0, MAX_MEMBERS).map((y): Member => {
      const m = (y ?? {}) as Record<string, unknown>
      return { id: str(m.id, '') || newId(), name: str(m.name, '', 30), weight: str(m.weight, '1') }
    })
    const expenses = (Array.isArray(ev.expenses) ? ev.expenses : []).slice(0, MAX_EXPENSES).map((y): Expense => {
      const e = (y ?? {}) as Record<string, unknown>
      return {
        id: str(e.id, '') || newId(),
        name: str(e.name, '', 60),
        cat: (catIds.includes(e.cat as string) ? e.cat : 'other') as CatId,
        amount: str(e.amount, ''),
        payerId: str(e.payerId, ''),
        all: e.all !== false,
        targets: Array.isArray(e.targets) ? e.targets.filter((t): t is string => typeof t === 'string').slice(0, MAX_MEMBERS) : [],
        note: str(e.note, '', 80),
      }
    })
    return {
      id: str(ev.id, '') || newId(),
      name: str(ev.name, '', 40),
      budget: str(ev.budget, ''),
      rounding: (rIds.includes(ev.rounding as string) ? ev.rounding : '1') as Rounding,
      members: members.length ? members : [newMember({ name: '自分' })],
      expenses,
      settled: Array.isArray(ev.settled) ? ev.settled.filter((t): t is string => typeof t === 'string').slice(0, 400) : [],
    }
  })
  const activeId = typeof o.activeId === 'string' && events.some((e) => e.id === o.activeId) ? o.activeId : events[0].id
  return { events, activeId }
}
