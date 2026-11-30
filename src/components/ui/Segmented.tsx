interface Option<T extends string | number> {
  value: T
  label: string
  sub?: string
}

interface SegmentedProps<T extends string | number> {
  label: string
  value: T
  options: Option<T>[]
  onChange: (value: T) => void
  /** グリッドの列数（スマホ時） */
  cols?: 1 | 2 | 3 | 4
  disabled?: boolean
}

const colClass = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-2 sm:grid-cols-4' } as const

/** タップしやすいボタン型の単一選択 */
export default function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  cols = 2,
  disabled,
}: SegmentedProps<T>) {
  return (
    <fieldset disabled={disabled} className={disabled ? 'opacity-50' : ''}>
      <legend className="mb-1 text-sm font-medium text-slate-600">{label}</legend>
      <div className={`grid gap-1.5 ${colClass[cols]}`}>
        {options.map((o) => {
          const active = o.value === value
          return (
            <button
              key={String(o.value)}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(o.value)}
              className={`min-h-11 rounded-lg border px-2 py-2 text-sm font-medium leading-tight transition ${
                active
                  ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'
              }`}
            >
              {o.label}
              {o.sub && <span className={`block text-[11px] font-normal ${active ? 'text-teal-100' : 'text-slate-400'}`}>{o.sub}</span>}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
