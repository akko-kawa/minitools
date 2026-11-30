import { diffDays, formatShort, isValidISO } from '../../lib/isoDate'
import { MAX_CUSTOM_PERIODS, type CustomPeriod } from './calc'
import { newPeriod } from './state'

interface Props {
  periods: CustomPeriod[]
  onChange: (periods: CustomPeriod[]) => void
  /** 新規追加の初期値に使う日付（基準日・開始日） */
  refDate: string
}

const dateInput =
  'h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100'

/** 独自の休業期間（GW・臨時休業など）の編集UI */
export default function CustomPeriodsEditor({ periods, onChange, refDate }: Props) {
  const full = periods.length >= MAX_CUSTOM_PERIODS

  const update = (id: string, patch: Partial<CustomPeriod>) => onChange(periods.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  const remove = (id: string) => onChange(periods.filter((p) => p.id !== id))
  const add = (p: Partial<CustomPeriod>) => !full && onChange([...periods, newPeriod(p)])

  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-medium text-slate-600">独自の休業期間（GW・臨時休業など）</legend>

      {periods.length === 0 && <p className="text-xs text-slate-400">会社やお店独自の連休・臨時休業日を追加できます。</p>}

      {periods.map((p) => {
        const ok = isValidISO(p.from) && isValidISO(p.to)
        const days = ok ? Math.abs(diffDays(p.from, p.to)) + 1 : 0
        return (
          <div key={p.id} className="space-y-2 rounded-lg border border-violet-200 bg-violet-50/50 p-2.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={p.label}
                maxLength={40}
                placeholder="期間名（例：GW休暇）"
                onChange={(e) => update(p.id, { label: e.target.value })}
                className={`${dateInput} flex-1`}
                aria-label="期間名"
              />
              <button
                type="button"
                onClick={() => remove(p.id)}
                className="h-10 shrink-0 rounded-lg px-3 text-sm text-slate-500 hover:bg-white hover:text-rose-600"
                aria-label={`${p.label || '休業期間'}を削除`}
              >
                削除
              </button>
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
              <input type="date" value={p.from} onChange={(e) => update(p.id, { from: e.target.value, to: p.to || e.target.value })} className={dateInput} aria-label="休業開始日" />
              <span className="text-slate-400">〜</span>
              <input type="date" value={p.to} onChange={(e) => update(p.id, { to: e.target.value })} className={dateInput} aria-label="休業終了日" />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <label className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 text-slate-600">
                <input type="checkbox" checked={p.yearly} onChange={(e) => update(p.id, { yearly: e.target.checked })} className="h-4 w-4 accent-violet-600" />
                毎年くり返す（月日で判定）
              </label>
              <span className={ok ? 'text-violet-700' : 'text-amber-600'}>
                {ok
                  ? `${formatShort(p.from <= p.to ? p.from : p.to)}〜${formatShort(p.from <= p.to ? p.to : p.from)}・${days}日間`
                  : '開始日と終了日を入力'}
              </span>
            </div>
          </div>
        )
      })}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={full}
          onClick={() => add({ from: isValidISO(refDate) ? refDate : '', to: isValidISO(refDate) ? refDate : '' })}
          className="min-h-10 rounded-full border border-violet-300 bg-white px-3 text-sm font-medium text-violet-700 hover:bg-violet-50 disabled:opacity-40"
        >
          ＋ 休業期間を追加
        </button>
      </div>
      {full && <p className="text-xs text-slate-400">最大{MAX_CUSTOM_PERIODS}件まで登録できます。</p>}
    </fieldset>
  )
}
