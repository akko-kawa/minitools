/**
 * 持ち物リスト＆重さ計算のデータ構造と計算（UI非依存）。
 * 重さ・数量は入力途中を壊さないよう文字列で保持し、計算時に clamp する。
 */

export type CatId = 'food' | 'hygiene' | 'clothing' | 'power' | 'valuables' | 'other'

export const CATEGORIES: { id: CatId; label: string; icon: string; color: string; bg: string }[] = [
  { id: 'food', label: '水・食料', icon: '💧', color: '#2563EB', bg: 'DDEBF7' },
  { id: 'hygiene', label: '衛生・トイレ', icon: '🧻', color: '#0D9488', bg: 'D9F2EE' },
  { id: 'clothing', label: '衣類・防寒', icon: '🧥', color: '#9333EA', bg: 'EDE4F7' },
  { id: 'power', label: '照明・電源・情報', icon: '🔦', color: '#D97706', bg: 'FCEBD0' },
  { id: 'valuables', label: '貴重品・医療', icon: '💊', color: '#DC2626', bg: 'FBE0E0' },
  { id: 'other', label: 'その他', icon: '🎒', color: '#64748B', bg: 'E7E9EE' },
]
export const catOf = (id: CatId) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[5]

export interface Item {
  id: string
  checked: boolean
  name: string
  cat: CatId
  /** 1個あたりの重さ（g） */
  grams: string
  qty: string
  /** true＝必須 / false＝あると便利 */
  must: boolean
  note: string
}

export interface Bag {
  id: string
  name: string
  /** 目標重量の上限（kg）。空欄＝制限なし */
  limitKg: string
  items: Item[]
}

export interface PackState {
  bags: Bag[]
  activeId: string
}

export const MAX_BAGS = 5
export const MAX_ITEMS = 200

export const LIMIT_PRESETS: { label: string; sub: string; value: string }[] = [
  { label: '成人男性', sub: '15kg', value: '15' },
  { label: '成人女性', sub: '10kg', value: '10' },
  { label: '子ども・高齢者', sub: '5kg', value: '5' },
  { label: '制限なし', sub: 'キャリー・車載', value: '' },
]

export const newId = () => Math.random().toString(36).slice(2, 10)
export const newItem = (p: Partial<Item> = {}): Item => ({ id: newId(), checked: false, name: '', cat: 'other', grams: '100', qty: '1', must: true, note: '', ...p })
export const newBag = (p: Partial<Bag> = {}): Bag => ({ id: newId(), name: '', limitKg: '10', items: [], ...p })

export function num(v: string, min: number, max: number, fallback = 0): number {
  const n = parseFloat(v)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}
export const itemGrams = (it: Item) => num(it.grams, 0, 1_000_000) * itemQty(it)
export const itemQty = (it: Item) => Math.round(num(it.qty, 0, 9999, 1))
export const limitG = (b: Bag): number | null => {
  const kg = parseFloat(b.limitKg)
  return Number.isFinite(kg) && kg > 0 ? Math.min(kg, 10_000) * 1000 : null
}

export interface CatSummary {
  id: CatId
  label: string
  icon: string
  color: string
  grams: number
  count: number
  share: number
}

export interface BagSummary {
  total: number
  mustOnly: number
  count: number
  packed: number
  limit: number | null
  /** 目標上限に対する割合（制限なしは null） */
  ratio: number | null
  level: 'ok' | 'warn' | 'over' | 'none'
  cats: CatSummary[]
  top: Item[]
}

export function summarize(b: Bag): BagSummary {
  const total = b.items.reduce((a, it) => a + itemGrams(it), 0)
  const mustOnly = b.items.reduce((a, it) => a + (it.must ? itemGrams(it) : 0), 0)
  const limit = limitG(b)
  const ratio = limit ? total / limit : null
  const level = ratio === null ? 'none' : ratio > 1 ? 'over' : ratio > 0.8 ? 'warn' : 'ok'
  const cats = CATEGORIES.map((c) => {
    const its = b.items.filter((it) => it.cat === c.id)
    const grams = its.reduce((a, it) => a + itemGrams(it), 0)
    return { id: c.id, label: c.label, icon: c.icon, color: c.color, grams, count: its.length, share: total > 0 ? grams / total : 0 }
  })
  const top = [...b.items].filter((it) => itemGrams(it) > 0).sort((x, y) => itemGrams(y) - itemGrams(x)).slice(0, 5)
  return { total, mustOnly, count: b.items.length, packed: b.items.filter((it) => it.checked).length, limit, ratio, level, cats, top }
}

/** カテゴリ順にまとめる（同じカテゴリ内は入力順） */
export function groupByCat(items: Item[]): { cat: (typeof CATEGORIES)[number]; items: Item[] }[] {
  return CATEGORIES.map((cat) => ({ cat, items: items.filter((it) => it.cat === cat.id) })).filter((g) => g.items.length)
}

const nf = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 0 })
/** 1,000g 未満は g、以上は kg（小数2桁） */
export const fmtW = (g: number) => (g < 1000 ? `${nf.format(g)}g` : `${(g / 1000).toFixed(2)}kg`)
export const fmtG = (g: number) => `${nf.format(g)}g`
export const fmtLimit = (b: Bag) => {
  const l = limitG(b)
  return l ? `${l / 1000}kg` : '制限なし'
}
export const bagLabel = (b: Bag, i: number) => b.name.trim() || `バッグ${i + 1}`
export const itemLabel = (it: Item) => it.name.trim() || '（品名未入力）'

/** LINE・メモアプリ用のテキスト */
export function bagText(b: Bag, index: number, withWeight: boolean): string {
  const s = summarize(b)
  const lines: string[] = []
  if (withWeight) {
    lines.push(`【${bagLabel(b, index)}】合計 ${fmtW(s.total)}／目安 ${fmtLimit(b)}${s.ratio !== null ? `（${Math.round(s.ratio * 100)}%）` : ''}`)
    lines.push(`準備済み ${s.packed}/${s.count}　必須だけなら ${fmtW(s.mustOnly)}`)
  } else {
    lines.push(`【${bagLabel(b, index)}】持ち物チェックリスト（${s.packed}/${s.count} 準備済み）`)
  }
  for (const g of groupByCat(b.items)) {
    const sub = s.cats.find((c) => c.id === g.cat.id)!
    lines.push('', withWeight ? `■${g.cat.label}（${fmtW(sub.grams)}）` : `■${g.cat.label}`)
    for (const it of g.items) {
      const q = itemQty(it)
      const parts = [`${it.checked ? '☑' : '□'} ${itemLabel(it)}${q !== 1 ? ` ×${q}` : ''}`]
      if (withWeight) parts.push(`（${fmtW(itemGrams(it))}）${it.must ? '' : '［あると便利］'}`)
      if (it.note.trim()) parts.push(` ${it.note.trim()}`)
      lines.push(parts.join(''))
    }
  }
  if (!b.items.length) lines.push('', '（持ち物が未登録です）')
  return lines.join('\n')
}

/** localStorage から読み込んだ値を検証・整形 */
export function sanitize(raw: unknown): PackState | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (!Array.isArray(o.bags) || !o.bags.length) return null
  const str = (v: unknown, d: string, max = 20) => (typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' ? String(v) : d)
  const catIds = CATEGORIES.map((c) => c.id) as string[]
  const bags = o.bags.slice(0, MAX_BAGS).map((x): Bag => {
    const b = (x ?? {}) as Record<string, unknown>
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, MAX_ITEMS).map((y): Item => {
      const it = (y ?? {}) as Record<string, unknown>
      return {
        id: str(it.id, '') || newId(),
        checked: it.checked === true,
        name: str(it.name, '', 60),
        cat: (catIds.includes(it.cat as string) ? it.cat : 'other') as CatId,
        grams: str(it.grams, ''),
        qty: str(it.qty, '1'),
        must: it.must !== false,
        note: str(it.note, '', 80),
      }
    })
    return { id: str(b.id, '') || newId(), name: str(b.name, '', 30), limitKg: str(b.limitKg, ''), items }
  })
  const activeId = typeof o.activeId === 'string' && bags.some((b) => b.id === o.activeId) ? o.activeId : bags[0].id
  return { bags, activeId }
}
