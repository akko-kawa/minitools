import { memo, type DragEvent } from 'react'
import { KIND_OPTIONS, fmtTime, type Kind, type Row, type TimedRow } from './model'

export type RowAction = 'up' | 'down' | 'insert' | 'duplicate' | 'delete'

interface Props {
  row: TimedRow
  index: number
  count: number
  onChange: (id: string, patch: Partial<Row>) => void
  onAction: (index: number, action: RowAction) => void
  /** ドラッグ＆ドロップ */
  armed: boolean
  dragOver: boolean
  onArm: (id: string | null) => void
  onDragStart: (index: number) => void
  onDragOverRow: (index: number) => void
  onDrop: (index: number) => void
}

export const KIND_STYLE: Record<Kind, string> = {
  main: 'border-slate-200 bg-white',
  break: 'border-amber-200 bg-amber-50',
  prep: 'border-slate-300 bg-slate-100',
}

const input =
  'h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 text-[15px] outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100'
const iconBtn = 'flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm text-slate-500 hover:bg-white hover:text-slate-800 disabled:opacity-30'

function RowCard({ row, index, count, onChange, onAction, armed, dragOver, onArm, onDragStart, onDragOverRow, onDrop }: Props) {
  const set = (patch: Partial<Row>) => onChange(row.id, patch)
  const bump = (d: number) => set({ min: String(Math.min(1440, Math.max(0, row.minutes + d))) })

  return (
    <div
      draggable={armed}
      onDragStart={(e: DragEvent) => {
        e.dataTransfer.effectAllowed = 'move'
        onDragStart(index)
      }}
      onDragOver={(e) => {
        e.preventDefault()
        onDragOverRow(index)
      }}
      onDrop={(e) => {
        e.preventDefault()
        onDrop(index)
      }}
      onDragEnd={() => onArm(null)}
      className={`rounded-2xl border p-3 shadow-sm transition ${KIND_STYLE[row.kind]} ${dragOver ? 'ring-2 ring-teal-400' : ''}`}
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-label="ドラッグして並べ替え"
          title="ドラッグして並べ替え"
          onPointerDown={() => onArm(row.id)}
          onPointerUp={() => onArm(null)}
          className="hidden h-9 w-7 cursor-grab items-center justify-center rounded text-slate-400 hover:bg-white active:cursor-grabbing sm:flex"
        >
          ⋮⋮
        </button>
        <span className="text-xs text-slate-400 tabular-nums">{index + 1}</span>
        <span className="text-lg font-bold tabular-nums text-slate-800">
          {fmtTime(row.startMin)}
          <span className="mx-1 text-slate-400">〜</span>
          {fmtTime(row.endMin)}
        </span>
        <select
          value={row.kind}
          onChange={(e) => set({ kind: e.target.value as Kind })}
          aria-label="区分"
          className="ml-auto h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm"
        >
          {KIND_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-2 sm:grid-cols-[auto_1fr]">
        <div className="flex items-center gap-1" role="group" aria-label="所要時間">
          <button type="button" onClick={() => bump(-5)} className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-600 active:bg-slate-100">
            -5
          </button>
          <button type="button" onClick={() => bump(-1)} className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-600 active:bg-slate-100">
            -1
          </button>
          <label className="relative">
            <span className="sr-only">所要時間（分）</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={1440}
              value={row.min}
              onChange={(e) => set({ min: e.target.value })}
              className="h-10 w-16 rounded-lg border border-slate-200 bg-white pr-6 text-center text-base font-bold outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
            <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">分</span>
          </label>
          <button type="button" onClick={() => bump(1)} className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-600 active:bg-slate-100">
            +1
          </button>
          <button type="button" onClick={() => bump(5)} className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-600 active:bg-slate-100">
            +5
          </button>
        </div>
        <input value={row.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} placeholder="プログラム名・内容" aria-label="プログラム名・内容" className={`${input} font-medium`} />
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <input value={row.owner} maxLength={60} onChange={(e) => set({ owner: e.target.value })} placeholder="担当・司会（任意）" aria-label="担当・司会" className={input} />
        <input value={row.note} maxLength={300} onChange={(e) => set({ note: e.target.value })} placeholder="備考・準備物・音響/照明メモ（任意）" aria-label="備考・準備物" className={input} />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-0.5 border-t border-black/5 pt-1.5">
        <button type="button" className={iconBtn} disabled={index === 0} onClick={() => onAction(index, 'up')} aria-label="上へ移動">
          ↑
        </button>
        <button type="button" className={iconBtn} disabled={index === count - 1} onClick={() => onAction(index, 'down')} aria-label="下へ移動">
          ↓
        </button>
        <button type="button" className={iconBtn} onClick={() => onAction(index, 'insert')}>
          ＋下に挿入
        </button>
        <button type="button" className={iconBtn} onClick={() => onAction(index, 'duplicate')}>
          複製
        </button>
        <button type="button" className={`${iconBtn} ml-auto hover:!text-rose-600`} onClick={() => onAction(index, 'delete')}>
          削除
        </button>
      </div>
    </div>
  )
}

export default memo(RowCard)
