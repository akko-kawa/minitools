import { cashText } from '../../lib/cash'
import { KINDS, MAX_AMOUNT, MAX_COUNT, WRAPS, shownAmount, yen, type Kind, type Line, type Row, type Rules, type Wrap } from './model'

const field = 'h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100'
const caption = 'mb-0.5 block text-xs font-medium text-slate-500'

interface Props {
  row: Row
  line: Line
  index: number
  rules: Rules
  onChange: (id: string, p: Partial<Row>) => void
  onDuplicate: (id: string) => void
  onDelete: (id: string) => void
}

export default function PersonRow({ row, line, index, rules, onChange, onDuplicate, onDelete }: Props) {
  const set = (p: Partial<Row>) => onChange(row.id, p)
  const amount = shownAmount(row, rules)
  const n = index + 1

  // 学年を選ぶとその学年の金額に合わせる。「その他」は今の金額を引き継ぐ
  const changeKind = (kind: Kind) => set({ kind, amount: kind === 'other' ? amount : null })

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-100 text-sm font-bold text-teal-800">{n}</span>
        <input
          value={row.name}
          maxLength={20}
          onChange={(e) => set({ name: e.target.value })}
          placeholder="名前・メモ（なくてもOK）"
          aria-label={`${n}行目の名前・メモ`}
          className={field}
        />
        <button
          type="button"
          onClick={() => onDelete(row.id)}
          aria-label={`${n}行目を削除`}
          className="h-11 shrink-0 rounded-lg border border-slate-200 px-3 text-sm text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
        >
          削除
        </button>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[1.2fr_1.2fr_0.7fr_1.2fr]">
        <label className="block">
          <span className={caption}>学年</span>
          <select value={row.kind} onChange={(e) => changeKind(e.target.value as Kind)} className={field}>
            {KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={caption}>1人の金額</span>
          <span className="relative block">
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_AMOUNT}
              step={500}
              value={amount}
              placeholder="0"
              onChange={(e) => set({ amount: e.target.value })}
              className={`${field} pr-8 text-right font-bold`}
            />
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">円</span>
          </span>
        </label>
        <label className="block">
          <span className={caption}>人数</span>
          <span className="relative block">
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_COUNT}
              value={row.count}
              onChange={(e) => set({ count: e.target.value })}
              className={`${field} pr-8 text-right font-bold`}
            />
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">人</span>
          </span>
        </label>
        <label className="block">
          <span className={caption}>包み方</span>
          <select value={row.wrap} onChange={(e) => set({ wrap: e.target.value as Wrap })} className={field}>
            {WRAPS.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
        <p className="text-slate-600">
          {line.amount > 0 ? (
            <>
              中身：<b className="text-slate-800">{cashText(line.each)}</b>
              {line.count > 1 && <span className="ml-1 text-slate-500">（{line.count}人で{yen(line.subtotal)}）</span>}
            </>
          ) : (
            <span className="text-slate-400">金額を入れると中身が出ます</span>
          )}
        </p>
        <div className="flex gap-1">
          {row.amount !== null && row.kind !== 'other' && (
            <button type="button" onClick={() => set({ amount: null })} className="min-h-11 rounded-lg px-2 text-teal-700 underline">
              学年の金額に戻す
            </button>
          )}
          <button type="button" onClick={() => onDuplicate(row.id)} aria-label={`${n}行目を複製`} className="min-h-11 rounded-lg px-2 text-slate-500 underline hover:text-slate-700">
            複製
          </button>
        </div>
      </div>
    </li>
  )
}
