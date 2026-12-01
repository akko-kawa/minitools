import { memo } from 'react'
import { CATEGORIES, catOf, fmtW, itemGrams, type CatId, type Item } from './model'

export type RowAction = 'up' | 'down' | 'duplicate' | 'delete'

interface Props {
  item: Item
  index: number
  count: number
  onChange: (id: string, p: Partial<Item>) => void
  onAction: (index: number, action: RowAction) => void
}

const field = 'h-11 min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100'
const small = 'flex h-11 min-w-11 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-30'

export default memo(function ItemRow({ item: it, index, count, onChange, onAction }: Props) {
  const set = (p: Partial<Item>) => onChange(it.id, p)
  const cat = catOf(it.cat)
  const qty = parseInt(it.qty, 10)
  const bumpQty = (d: number) => set({ qty: String(Math.max(0, Math.min(9999, (Number.isFinite(qty) ? qty : 0) + d))) })
  return (
    <div className={`rounded-2xl border bg-white p-3 shadow-sm ${it.checked ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200'}`} style={{ borderLeft: `5px solid ${cat.color}` }}>
      <div className="flex items-center gap-2">
        <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center" title="荷造り完了">
          <input type="checkbox" checked={it.checked} onChange={(e) => set({ checked: e.target.checked })} className="h-6 w-6 accent-emerald-600" aria-label={`${it.name || '品名未入力'}の荷造り完了`} />
        </label>
        <input value={it.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} placeholder="品名" aria-label="品名" className={`${field} flex-1 ${it.checked ? 'text-slate-400 line-through' : ''}`} />
        <button
          type="button"
          onClick={() => set({ must: !it.must })}
          aria-pressed={it.must}
          title="タップで「必須」「あると便利」を切り替え"
          className={`h-11 shrink-0 rounded-full px-3 text-xs font-bold ${it.must ? 'bg-rose-600 text-white' : 'border border-slate-300 bg-white text-slate-500'}`}
        >
          {it.must ? '必須' : 'あると便利'}
        </button>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto_minmax(0,1fr)]">
        <select value={it.cat} onChange={(e) => set({ cat: e.target.value as CatId })} aria-label="カテゴリ" className={`${field} col-span-2 sm:col-span-1`}>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.icon} {c.label}
            </option>
          ))}
        </select>
        <label className="relative block">
          <span className="sr-only">1個あたりの重さ（g）</span>
          <input type="number" inputMode="decimal" min={0} value={it.grams} onChange={(e) => set({ grams: e.target.value })} className={`${field} w-full pr-14 text-right`} />
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">g/個</span>
        </label>
        <div className="flex items-center gap-1" role="group" aria-label="数量">
          <button type="button" onClick={() => bumpQty(-1)} className={small} aria-label="数量を減らす">
            −
          </button>
          <input type="number" inputMode="numeric" min={0} value={it.qty} onChange={(e) => set({ qty: e.target.value })} aria-label="数量" className={`${field} w-14 text-center`} />
          <button type="button" onClick={() => bumpQty(1)} className={small} aria-label="数量を増やす">
            ＋
          </button>
        </div>
        <div className="col-span-2 flex h-11 items-center justify-end rounded-lg bg-slate-50 px-3 sm:col-span-1">
          <span className="mr-1.5 text-xs text-slate-500">小計</span>
          <span className="font-bold tabular-nums text-slate-800">{fmtW(itemGrams(it))}</span>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input value={it.note} maxLength={80} onChange={(e) => set({ note: e.target.value })} placeholder="備考・期限メモ（例：賞味期限 2028/05、玄関収納）" aria-label="備考・期限メモ" className={`${field} min-w-[12rem] flex-1 text-sm`} />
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
          <button type="button" onClick={() => onAction(index, 'delete')} className={`${small} hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600`}>
            削除
          </button>
        </div>
      </div>
    </div>
  )
})
