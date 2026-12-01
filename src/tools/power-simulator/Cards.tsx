import { memo } from 'react'
import NumberField from '../../components/ui/NumberField'
import Segmented from '../../components/ui/Segmented'
import { EFF_MAX, EFF_MIN, calcBattery, fmtCharges, fmtDuration, fmtWh, fmtYen, type Battery, type Device, type DeviceCalc } from './model'

const input =
  'h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100'
const delBtn = 'flex h-11 shrink-0 items-center rounded-lg border border-slate-200 px-3 text-sm text-slate-500 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600'

interface BatteryCardProps {
  battery: Battery
  index: number
  onChange: (id: string, p: Partial<Battery>) => void
  onDelete: (id: string) => void
}

export const BatteryCard = memo(function BatteryCard({ battery: b, index, onChange, onDelete }: BatteryCardProps) {
  const c = calcBattery(b)
  const set = (p: Partial<Battery>) => onChange(b.id, p)
  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-800">{index + 1}</span>
        <input value={b.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} placeholder="例：リビング用ポータブル電源" aria-label="機器名" className={input} />
        <button type="button" onClick={() => onDelete(b.id)} className={delBtn} aria-label={`${index + 1}台目を削除`}>
          削除
        </button>
      </div>

      <Segmented
        label="容量の入力形式"
        value={b.mode}
        onChange={(mode) => {
          // 切り替え時、空欄なら現在の換算値を引き継ぐ
          if (mode === 'wh' && !(parseFloat(b.wh) > 0) && c.rated > 0) set({ mode, wh: String(Math.round(c.rated * 10) / 10) })
          else set({ mode })
        }}
        options={[
          { value: 'wh', label: 'Wh で入力', sub: 'ポータブル電源など' },
          { value: 'mah', label: 'mAh＋電圧で入力', sub: 'モバイルバッテリー' },
        ]}
      />

      {b.mode === 'wh' ? (
        <NumberField label="定格容量" unit="Wh" value={b.wh} onChange={(wh) => set({ wh })} step={50} min={0} max={1_000_000} decimals={1} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <NumberField label="容量" unit="mAh" value={b.mah} onChange={(mah) => set({ mah })} step={1000} min={0} max={10_000_000} decimals={0} />
          <NumberField label="電圧" unit="V" value={b.volt} onChange={(volt) => set({ volt })} step={0.1} min={1} max={60} decimals={2} hint="モバイルバッテリーは通常 3.6〜3.7V" />
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600 sm:col-span-2">
            {Number(c.mah).toLocaleString('ja-JP')}mAh × {c.volt}V ÷ 1000 ＝ <b className="text-slate-800">{fmtWh(c.rated)}</b>
          </p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <NumberField label="現在の充電残量" unit="%" value={b.soc} onChange={(soc) => set({ soc })} step={10} min={0} max={100} decimals={0} />
          <div className="mt-1.5 flex gap-1.5">
            {['100', '80', '50'].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => set({ soc: v })}
                className={`min-h-9 flex-1 rounded-md border text-xs font-medium ${b.soc === v ? 'border-teal-600 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}
              >
                {v}%{v === '80' ? '（備蓄）' : ''}
              </button>
            ))}
          </div>
        </div>
        <NumberField
          label="変換効率（実効係数）"
          unit="%"
          value={b.eff}
          onChange={(eff) => set({ eff })}
          step={5}
          min={EFF_MIN}
          max={EFF_MAX}
          decimals={0}
          hint={`${EFF_MIN}〜${EFF_MAX}%。AC（コンセント）出力なら80%前後が目安`}
        />
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm">
        <span className="text-slate-600">
          定格 {fmtWh(c.rated)} × 残量{c.soc}% × 効率{c.eff}%
        </span>
        <span className="font-bold text-amber-900">
          実際に使える：<span className="text-lg tabular-nums">{fmtWh(c.usable)}</span>
        </span>
      </div>
    </div>
  )
})

interface DeviceCardProps {
  device: Device
  calc: DeviceCalc
  index: number
  onChange: (id: string, p: Partial<Device>) => void
  onDelete: (id: string) => void
}

export const DeviceCard = memo(function DeviceCard({ device: d, calc: c, index, onChange, onDelete }: DeviceCardProps) {
  const set = (p: Partial<Device>) => onChange(d.id, p)
  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sm font-bold text-sky-800">{index + 1}</span>
        <input value={d.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} placeholder="例：LEDランタン" aria-label="家電・機器名" className={input} />
        <button type="button" onClick={() => onDelete(d.id)} className={delBtn} aria-label={`${index + 1}行目を削除`}>
          削除
        </button>
      </div>

      <div className="grid gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3">
        <NumberField label="消費電力" unit="W" value={d.watt} onChange={(watt) => set({ watt })} step={5} min={0} max={100_000} decimals={1} />
        <NumberField label="1日の使用時間" unit="h/日" value={d.hours} onChange={(hours) => set({ hours })} step={0.5} min={0} max={24} decimals={2} />
        <NumberField label="台数" unit="台" value={d.qty} onChange={(qty) => set({ qty })} step={1} min={0} max={1000} decimals={0} />
      </div>

      <label className="flex min-h-9 items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={d.phone} onChange={(e) => set({ phone: e.target.checked })} className="h-5 w-5 accent-teal-600" />
        スマホ充電として「約◯回充電」も表示する（1回≒12Wh）
      </label>

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl bg-amber-50 px-3 py-2">
          <div className="text-xs font-bold text-amber-800">【防災・アウトドア】単体での連続稼働</div>
          <div className="mt-0.5 text-xl font-bold tabular-nums text-amber-950">{fmtDuration(c.runtimeH)}</div>
          {c.charges !== null && <div className="text-sm font-medium text-amber-900">📱 {fmtCharges(c.charges, c.qty)}</div>}
          {c.load >= 500 && <div className="mt-1 text-xs text-rose-700">⚠ 使用時 {c.load.toLocaleString('ja-JP')}W。定格出力がこれ以上の機種でないと動きません</div>}
        </div>
        <div className="rounded-xl bg-sky-50 px-3 py-2">
          <div className="text-xs font-bold text-sky-800">【普段使い】電気代の目安</div>
          <dl className="mt-1 grid grid-cols-3 gap-1 text-center">
            {[
              ['1時間', c.costHour],
              ['1日', c.costDay],
              ['1ヶ月', c.costMonth],
            ].map(([k, v]) => (
              <div key={k as string}>
                <dt className="text-[11px] text-sky-700">{k}</dt>
                <dd className="text-sm font-bold tabular-nums text-sky-950">{fmtYen(v as number)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  )
})
