import { useId } from 'react'

interface NumberFieldProps {
  label: string
  /** 入力途中の値（"1." など）を扱えるよう文字列で受け渡す */
  value: string
  onChange: (value: string) => void
  unit?: string
  step?: number
  min?: number
  max?: number
  /** ±ボタンで丸める小数桁数 */
  decimals?: number
  disabled?: boolean
  hint?: string
}

/** スマホでも押しやすい ± ボタン付き数値入力 */
export default function NumberField({
  label,
  value,
  onChange,
  unit,
  step = 1,
  min = -Infinity,
  max = Infinity,
  decimals = 1,
  disabled,
  hint,
}: NumberFieldProps) {
  const id = useId()
  const bump = (dir: 1 | -1) => {
    const cur = parseFloat(value)
    const base = Number.isFinite(cur) ? cur : 0
    const next = Math.min(max, Math.max(min, base + dir * step))
    onChange(String(Number(next.toFixed(decimals))))
  }
  const btn =
    'flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-xl text-slate-600 active:bg-slate-100 disabled:opacity-40'

  return (
    <div className={disabled ? 'opacity-50' : ''}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-600">
        {label}
      </label>
      <div className="flex items-center gap-1.5">
        <button type="button" className={btn} onClick={() => bump(-1)} disabled={disabled} aria-label={`${label}を減らす`}>
          −
        </button>
        <div className="relative min-w-0 flex-1">
          <input
            id={id}
            type="number"
            inputMode="decimal"
            value={value}
            min={Number.isFinite(min) ? min : undefined}
            max={Number.isFinite(max) ? max : undefined}
            step={step}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 pr-10 text-center text-base font-semibold outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
          />
          {unit && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">{unit}</span>}
        </div>
        <button type="button" className={btn} onClick={() => bump(1)} disabled={disabled} aria-label={`${label}を増やす`}>
          ＋
        </button>
      </div>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  )
}
