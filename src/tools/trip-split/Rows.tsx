import { memo } from 'react'
import { CATEGORIES, WEIGHT_PRESETS, catOf, type CatId, type Expense, type Member } from './model'

const field = 'h-11 min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100'
const small = 'flex h-11 min-w-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-30'
const del = `${small} hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600`

export type RowAction = 'up' | 'down' | 'duplicate' | 'delete'

interface MemberRowProps {
  member: Member
  index: number
  label: string
  canDelete: boolean
  showWeight: boolean
  onChange: (id: string, p: Partial<Member>) => void
  onDelete: (id: string) => void
}

export const MemberRow = memo(function MemberRow({ member: m, index, label, canDelete, showWeight, onChange, onDelete }: MemberRowProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-100 text-sm font-bold text-teal-800">{index + 1}</span>
        <input value={m.name} maxLength={30} onChange={(e) => onChange(m.id, { name: e.target.value })} placeholder={label} aria-label="メンバー名" className={`${field} min-w-0 flex-1`} />
        <button type="button" onClick={() => onDelete(m.id)} disabled={!canDelete} className={del} aria-label={`${label}を削除`}>
          削除
        </button>
      </div>
      {showWeight && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-500">負担比率</span>
          {WEIGHT_PRESETS.map((p) => {
            const active = parseFloat(m.weight) === parseFloat(p.value)
            return (
              <button
                key={p.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(m.id, { weight: p.value })}
                className={`min-h-9 rounded-full border px-2.5 text-xs font-medium ${active ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-teal-400'}`}
              >
                {p.label}
              </button>
            )
          })}
          <label className="flex items-center gap-1 text-xs text-slate-500">
            自由入力
            <input type="number" inputMode="decimal" min={0} max={100} step={0.1} value={m.weight} onChange={(e) => onChange(m.id, { weight: e.target.value })} aria-label={`${label}の負担比率`} className={`${field} h-9 w-16 text-center text-sm`} />
          </label>
        </div>
      )}
    </div>
  )
})

interface ExpenseRowProps {
  expense: Expense
  index: number
  count: number
  members: Member[]
  labels: Map<string, string>
  personal: boolean
  onChange: (id: string, p: Partial<Expense>) => void
  onAction: (index: number, action: RowAction) => void
}

export const ExpenseRow = memo(function ExpenseRow({ expense: e, index, count, members, labels, personal, onChange, onAction }: ExpenseRowProps) {
  const set = (p: Partial<Expense>) => onChange(e.id, p)
  const cat = catOf(e.cat)
  const payerId = members.some((m) => m.id === e.payerId) ? e.payerId : (members[0]?.id ?? '')
  const isTarget = (id: string) => e.all || e.targets.includes(id)
  const toggle = (id: string) => {
    const cur = e.all ? members.map((m) => m.id) : e.targets.filter((t) => members.some((m) => m.id === t))
    const next = cur.includes(id) ? cur.filter((t) => t !== id) : [...cur, id]
    set(next.length === members.length ? { all: true, targets: [] } : { all: false, targets: next })
  }
  const noTarget = !e.all && !members.some((m) => e.targets.includes(m.id))

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm" style={{ borderLeft: `5px solid ${cat.color}` }}>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1fr)]">
        <input value={e.name} maxLength={60} onChange={(ev) => set({ name: ev.target.value })} placeholder="項目名（例：新幹線代）" aria-label="項目名" className={field} />
        <select value={e.cat} onChange={(ev) => set({ cat: ev.target.value as CatId })} aria-label="カテゴリ" className={field}>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.icon} {c.label}
            </option>
          ))}
        </select>
        <label className="relative block">
          <span className="sr-only">金額（円）</span>
          <input type="number" inputMode="numeric" min={0} value={e.amount} onChange={(ev) => set({ amount: ev.target.value })} placeholder="0" className={`${field} w-full pr-8 text-right font-bold`} />
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">円</span>
        </label>
      </div>

      {!personal && (
        <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,12rem)_1fr] sm:items-start">
          <label className="block">
            <span className="mb-0.5 block text-xs font-medium text-slate-500">支払った人（立替者）</span>
            <select value={payerId} onChange={(ev) => set({ payerId: ev.target.value })} className={`${field} w-full`}>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {labels.get(m.id)}
                </option>
              ))}
            </select>
          </label>
          <div>
            <span className="mb-0.5 block text-xs font-medium text-slate-500">負担する人（タップでON/OFF）</span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={e.all}
                onClick={() => set({ all: true, targets: [] })}
                className={`min-h-9 rounded-full border px-3 text-xs font-bold ${e.all ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white text-slate-500'}`}
              >
                全員
              </button>
              {members.map((m) => {
                const on = isTarget(m.id)
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(m.id)}
                    className={`min-h-9 rounded-full border px-3 text-xs font-medium ${on ? 'border-teal-300 bg-teal-50 text-teal-800' : 'border-slate-200 bg-white text-slate-400 line-through'}`}
                  >
                    {on ? '✓ ' : ''}
                    {labels.get(m.id)}
                  </button>
                )
              })}
            </div>
            {noTarget && <p className="mt-1 text-xs text-rose-700">負担する人がいません。立替者の自己負担として計算します。</p>}
          </div>
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input value={e.note} maxLength={80} onChange={(ev) => set({ note: ev.target.value })} placeholder="メモ（日付・店名など）" aria-label="メモ" className={`${field} min-w-[10rem] flex-1 text-sm`} />
        <div className="flex gap-1">
          <button type="button" onClick={() => onAction(index, 'up')} disabled={index === 0} className={small} aria-label="上へ移動">
            ↑
          </button>
          <button type="button" onClick={() => onAction(index, 'down')} disabled={index === count - 1} className={small} aria-label="下へ移動">
            ↓
          </button>
          <button type="button" onClick={() => onAction(index, 'duplicate')} className={small}>
            複製
          </button>
          <button type="button" onClick={() => onAction(index, 'delete')} className={del}>
            削除
          </button>
        </div>
      </div>
    </div>
  )
})
