import { useCallback, useEffect, useMemo, useState } from 'react'
import AdSlot from '../../components/AdSlot'
import ToolCard from '../../components/ToolCard'
import NumberField from '../../components/ui/NumberField'
import { tools } from '../../data/tools'
import { usePageMeta } from '../../hooks/usePageMeta'
import { downloadBlob, XLSX_MIME } from '../../lib/download'
import { copyText } from '../../lib/exportSvgPng'
import { BatteryCard, DeviceCard } from './Cards'
import Guide from './Guide'
import ToolDates from '../../components/ToolDates'
import ToolSupplement from '../../components/ToolSupplement'
import ToolScreenshots from '../../components/ToolScreenshots'
import {
  BATTERY_PRESETS,
  DEVICE_PRESETS,
  MAX_BATTERIES,
  MAX_DEVICES,
  batteryLabel,
  calcAll,
  deviceFromPreset,
  deviceLabel,
  fmtCharges,
  fmtDays,
  fmtDuration,
  fmtNum,
  fmtWh,
  fmtYen,
  initialState,
  newBattery,
  newDevice,
  sanitize,
  summaryText,
  type Battery,
  type Device,
  type PowerState,
} from './model'

const TITLE = 'ポータブル電源の稼働時間計算'
const SEO_TITLE = 'ポータブル電源の稼働時間計算｜何時間使える？電気代も計算'
const STORAGE_KEY = 'minitools:power-simulator:v1'
const RELATED = ['wareki-age', 'business-days']

function initial(): PowerState {
  try {
    const saved = sanitize(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null'))
    if (saved) return saved
  } catch {
    /* 保存データが壊れている・使えない場合は初期値 */
  }
  return initialState()
}

function todayJa(): string {
  const d = new Date()
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}

const sectionCls = 'space-y-4 rounded-2xl border border-slate-200 bg-slate-100/60 p-3 sm:p-4 print:hidden'
const h2 = 'flex items-center gap-2 text-lg font-bold text-slate-800'
const presetBtn = 'min-h-11 rounded-lg border px-2.5 py-1.5 text-left text-sm font-medium leading-tight disabled:opacity-40'

export default function PowerSimulatorPage() {
  usePageMeta({
    title: SEO_TITLE,
    description:
      'ポータブル電源・モバイルバッテリーで家電が何時間動くか、停電時に何日もつかを計算。mAh→Wh換算、変換効率・充電残量を考慮。家電の電気代（1時間・1日・1ヶ月・1年）も同時に計算し、Excel・印刷・テキストコピーに対応。オフラインでも使えます。',
  })

  const [s, setS] = useState<PowerState>(initial)
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<boolean | null>(null)
  const [printSize, setPrintSize] = useState<'a4' | 'memo'>('a4')

  // 端末内（localStorage）に自動保存。サーバーには送らない
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
        setSaved(true)
      } catch {
        setSaved(false)
      }
    }, 300)
    return () => window.clearTimeout(id)
  }, [s])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(''), 2200)
    return () => window.clearTimeout(id)
  }, [toast])

  const r = useMemo(() => calcAll(s), [s])
  const today = todayJa()

  const changeBattery = useCallback((id: string, p: Partial<Battery>) => setS((prev) => ({ ...prev, batteries: prev.batteries.map((b) => (b.id === id ? { ...b, ...p } : b)) })), [])
  const deleteBattery = useCallback((id: string) => setS((prev) => ({ ...prev, batteries: prev.batteries.filter((b) => b.id !== id) })), [])
  const addBattery = (b: Battery) => setS((prev) => (prev.batteries.length >= MAX_BATTERIES ? prev : { ...prev, batteries: [...prev.batteries, b] }))

  const changeDevice = useCallback((id: string, p: Partial<Device>) => setS((prev) => ({ ...prev, devices: prev.devices.map((d) => (d.id === id ? { ...d, ...p } : d)) })), [])
  const deleteDevice = useCallback((id: string) => setS((prev) => ({ ...prev, devices: prev.devices.filter((d) => d.id !== id) })), [])
  const addDevice = (d: Device) => setS((prev) => (prev.devices.length >= MAX_DEVICES ? prev : { ...prev, devices: [...prev.devices, d] }))

  const resetAll = () => {
    if (!window.confirm('入力内容をすべて消して、初期状態に戻しますか？')) return
    setS(initialState())
  }

  const handleExcel = async () => {
    setBusy(true)
    try {
      const [mod, { buildPowerXlsx }] = await Promise.all([import('exceljs'), import('./excel')])
      const ExcelJS = ((mod as unknown as { default?: typeof mod }).default ?? mod) as typeof mod
      downloadBlob(await buildPowerXlsx(ExcelJS, s, today), '電源稼働時間_電気代シミュレーション.xlsx', XLSX_MIME)
      setToast('Excelファイルを保存しました')
    } catch (e) {
      console.error(e)
      setToast('Excelファイルの作成に失敗しました')
    } finally {
      setBusy(false)
    }
  }

  const handleCopy = async () => setToast((await copyText(summaryText(s, today))) ? 'テキストをコピーしました' : 'コピーできませんでした')
  const related = tools.filter((x) => RELATED.includes(x.id))
  const memo = printSize === 'memo'

  return (
    <div className="space-y-6 print:space-y-0">
      <header className="print:hidden">
        <h1 className="text-2xl font-bold leading-tight">{TITLE}</h1>
        <ToolDates toolId="power-simulator" />
        <p className="mt-2 text-sm text-slate-500">
          手持ちのバッテリーで家電が何時間動くか、停電時に何日もつかを計算。同じ家電の普段の電気代もまとめてわかります。
        </p>
        <div className="mt-3 space-y-2 text-sm">
          <p className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sky-900">
            <span aria-hidden="true">📴</span>
            <span>
              このツールは<b>一度開けばオフラインでも動作</b>します（ホーム画面に追加しておくと便利）。<b>停電・通信障害でネットがつながらない時</b>でも計算できます。
            </span>
          </p>
          <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-900">
            <span aria-hidden="true">🔒</span>
            <span>
              入力内容はこの端末のブラウザ（localStorage）にだけ自動保存され、<b>サーバーへは一切送信しません</b>。リロードしても消えません。
              {saved === false && <b className="text-rose-700">（このブラウザでは保存できない設定のため、リロードすると消えます）</b>}
            </span>
          </p>
        </div>
      </header>

      {/* 1. バッテリー */}
      <section className={sectionCls} aria-labelledby="sec-battery">
        <h2 id="sec-battery" className={h2}>
          <span aria-hidden="true">🔋</span>手持ちのバッテリー
        </h2>

        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-amber-500 p-4 text-white shadow-md">
          <div>
            <div className="text-xs text-amber-50">定格合計容量（{s.batteries.length}台）</div>
            <div className="text-2xl font-bold tabular-nums sm:text-3xl">{fmtWh(r.totalRated)}</div>
          </div>
          <div className="border-l border-amber-300 pl-3">
            <div className="text-xs text-amber-50">実際に使える電力量（実効）</div>
            <div className="text-2xl font-bold tabular-nums sm:text-3xl">{fmtWh(r.totalUsable)}</div>
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-slate-600">ワンタップで追加</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {BATTERY_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => addBattery(p.make())}
                disabled={s.batteries.length >= MAX_BATTERIES}
                className={`${presetBtn} border-amber-200 bg-white text-amber-900 hover:bg-amber-50`}
              >
                ＋ {p.label}
                <span className="block text-xs font-normal text-slate-500">{p.sub}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {s.batteries.map((b, i) => (
            <BatteryCard key={b.id} battery={b} index={i} onChange={changeBattery} onDelete={deleteBattery} />
          ))}
          {!s.batteries.length && <p className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-400">バッテリーが未登録です。上のボタンから追加してください。</p>}
          <button
            type="button"
            onClick={() => addBattery(newBattery())}
            disabled={s.batteries.length >= MAX_BATTERIES}
            className="min-h-12 w-full rounded-2xl border-2 border-dashed border-amber-300 bg-white text-sm font-bold text-amber-800 hover:bg-amber-50 disabled:opacity-40"
          >
            ＋ 空欄のバッテリーを追加
          </button>
        </div>
      </section>

      {/* 2. 家電 */}
      <section className={sectionCls} aria-labelledby="sec-device">
        <h2 id="sec-device" className={h2}>
          <span aria-hidden="true">🔌</span>使いたい家電・デバイス
        </h2>

        <div className="max-w-xs rounded-2xl border border-slate-200 bg-white p-3">
          <NumberField label="電気代の単価" unit="円/kWh" value={s.price} onChange={(price) => setS((prev) => ({ ...prev, price }))} step={1} min={0} max={1000} decimals={2} hint="目安：31円/kWh（全国家庭電気製品公正取引協議会）" />
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-slate-600">定番家電をワンタップで追加</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {DEVICE_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => addDevice(deviceFromPreset(p))}
                disabled={s.devices.length >= MAX_DEVICES}
                className={`${presetBtn} border-sky-200 bg-white text-sky-900 hover:bg-sky-50`}
              >
                {p.icon} {p.name}
                <span className="block text-xs font-normal text-slate-500">{p.watt.toLocaleString('ja-JP')}W</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {s.devices.map((d, i) => (
            <DeviceCard key={d.id} device={d} calc={r.devices[i]} index={i} onChange={changeDevice} onDelete={deleteDevice} />
          ))}
          {!s.devices.length && <p className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-400">家電が未登録です。上のボタンから追加してください。</p>}
          <button
            type="button"
            onClick={() => addDevice(newDevice())}
            disabled={s.devices.length >= MAX_DEVICES}
            className="min-h-12 w-full rounded-2xl border-2 border-dashed border-sky-300 bg-white text-sm font-bold text-sky-800 hover:bg-sky-50 disabled:opacity-40"
          >
            ＋ 空欄の家電を追加
          </button>
        </div>
      </section>

      {/* 3. 総合結果 */}
      <section className="space-y-4 print:hidden" aria-labelledby="sec-summary">
        <h2 id="sec-summary" className={h2}>
          <span aria-hidden="true">📊</span>総合シミュレーション結果
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => window.print()} className="min-h-11 rounded-xl bg-amber-600 px-4 text-sm font-bold text-white hover:brightness-110">
            🖨 稼働目安メモを印刷・PDF保存
          </button>
          <div className="flex rounded-lg bg-slate-100 p-1 text-xs" role="group" aria-label="印刷サイズ">
            {(
              [
                ['a4', 'A4用紙1枚'],
                ['memo', '切り取りメモサイズ'],
              ] as const
            ).map(([v, l]) => (
              <button key={v} type="button" aria-pressed={printSize === v} onClick={() => setPrintSize(v)} className={`min-h-9 rounded-md px-2.5 font-medium ${printSize === v ? 'bg-white text-amber-700 shadow-sm' : 'text-slate-500'}`}>
                {l}
              </button>
            ))}
          </div>
          <button type="button" onClick={handleExcel} disabled={busy} className="min-h-11 rounded-xl bg-[#1d6f42] px-4 text-sm font-bold text-white hover:brightness-110 disabled:opacity-40">
            {busy ? '作成中…' : 'Excel (.xlsx) で保存'}
          </button>
          <button type="button" onClick={handleCopy} className="min-h-11 rounded-xl border border-teal-600 bg-white px-4 text-sm font-bold text-teal-700 hover:bg-teal-50">
            テキストでコピー（LINE・メモ用）
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <h3 className="text-sm font-bold text-amber-900">🏠 防災・停電時の併用シミュレーション</h3>
            <p className="mt-1 text-xs text-amber-800">リストの全家電を「1日の使用時間」どおりに毎日使った場合</p>
            <dl className="mt-3 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-sm text-slate-600">1日の合計消費電力量</dt>
                <dd className="text-lg font-bold tabular-nums">{fmtNum(r.totalDailyWh, 1)} Wh/日</dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-sm text-slate-600">使える電力量（実効）</dt>
                <dd className="text-lg font-bold tabular-nums">{fmtWh(r.totalUsable)}</dd>
              </div>
            </dl>
            <div className="mt-3 rounded-xl bg-white p-3 text-center">
              <div className="text-xs font-bold text-amber-800">手持ちバッテリーでもつ期間</div>
              <div className="mt-1 text-3xl font-extrabold tabular-nums text-amber-950 sm:text-4xl">{fmtDays(r.days)}</div>
            </div>
            {r.totalLoad > 0 && (
              <p className="mt-2 text-xs text-slate-600">
                ※全家電を同時に使うと合計 <b>{r.totalLoad.toLocaleString('ja-JP')}W</b>。ポータブル電源の定格出力（W）がこれを下回る場合は、同時には使えません。
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
            <h3 className="text-sm font-bold text-sky-900">💴 普段の電気代まとめ</h3>
            <p className="mt-1 text-xs text-sky-800">コンセントで毎日同じように使った場合（{fmtNum(r.price, 1)}円/kWh）</p>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              {(
                [
                  ['1日', r.costDay],
                  ['1ヶ月（30日）', r.costMonth],
                  ['1年間（365日）', r.costYear],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="rounded-xl bg-white px-1 py-3">
                  <dt className="text-xs text-sky-700">{k}</dt>
                  <dd className="mt-1 text-lg font-bold tabular-nums text-sky-950 sm:text-xl">{fmtYen(v)}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-xs text-slate-600">1日の消費電力量 {fmtNum(r.totalDailyWh, 1)}Wh ＝ {fmtNum(r.totalDailyWh / 1000, 1)}kWh</p>
          </div>
        </div>

        <div className="text-right">
          <button type="button" onClick={resetAll} className="min-h-11 rounded-lg px-3 text-sm text-slate-500 underline hover:text-slate-700">
            入力をすべてリセット
          </button>
        </div>
      </section>

      {/* 印刷用：停電時稼働目安表 */}
      <div className={`print-exact hidden print:block ${memo ? 'w-[120mm] border-2 border-dashed border-slate-500 p-[5mm] text-[8.5pt]' : 'text-[10pt]'}`}>
        <h2 className={`font-bold ${memo ? 'text-[12pt]' : 'text-[17pt]'}`}>⚡ 停電時 稼働目安表</h2>
        <p className="mt-0.5">作成日：{today}　※残量・変換効率を考慮した目安です</p>

        <table className="mt-2 w-full border-collapse">
          <thead>
            <tr style={{ background: '#FCE4D6' }}>
              {['バッテリー', '定格容量', '残量', '使える量'].map((h) => (
                <th key={h} className="border border-slate-500 px-1.5 py-0.5 text-center">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.batteries.map((b, i) => {
              const c = r.batteries[i]
              return (
                <tr key={b.id}>
                  <td className="border border-slate-500 px-1.5 py-0.5">{batteryLabel(b, i)}</td>
                  <td className="whitespace-nowrap border border-slate-500 px-1.5 py-0.5 text-right">{b.mode === 'mah' ? `${fmtNum(c.mah)}mAh（${fmtWh(c.rated)}）` : fmtWh(c.rated)}</td>
                  <td className="whitespace-nowrap border border-slate-500 px-1.5 py-0.5 text-right">{fmtNum(c.soc)}%</td>
                  <td className="whitespace-nowrap border border-slate-500 px-1.5 py-0.5 text-right">{fmtWh(c.usable)}</td>
                </tr>
              )
            })}
            <tr style={{ background: '#E2EFDA' }} className="font-bold">
              <td className="border border-slate-500 px-1.5 py-0.5">合計</td>
              <td className="border border-slate-500 px-1.5 py-0.5 text-right">{fmtWh(r.totalRated)}</td>
              <td className="border border-slate-500 px-1.5 py-0.5" />
              <td className="border border-slate-500 px-1.5 py-0.5 text-right">{fmtWh(r.totalUsable)}</td>
            </tr>
          </tbody>
        </table>

        <table className="mt-2 w-full border-collapse">
          <thead>
            <tr style={{ background: '#D9E1F2' }}>
              {['家電', '消費電力', 'これだけ使うと（連続）', ...(memo ? [] : ['1日の使用'])].map((h) => (
                <th key={h} className="border border-slate-500 px-1.5 py-0.5 text-center">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.devices.map((d, i) => {
              const c = r.devices[i]
              return (
                <tr key={d.id} className="break-inside-avoid">
                  <td className="border border-slate-500 px-1.5 py-0.5">{deviceLabel(d, i)}</td>
                  <td className="whitespace-nowrap border border-slate-500 px-1.5 py-0.5 text-right">
                    {fmtNum(c.watt, 1)}W{c.qty !== 1 ? `×${c.qty}` : ''}
                  </td>
                  <td className="border border-slate-500 px-1.5 py-0.5 font-bold">
                    {fmtDuration(c.runtimeH)}
                    {c.charges !== null && <span className="font-normal">／{fmtCharges(c.charges, c.qty)}</span>}
                  </td>
                  {!memo && <td className="whitespace-nowrap border border-slate-500 px-1.5 py-0.5 text-right">{fmtNum(c.hours, 1)}時間/日</td>}
                </tr>
              )
            })}
          </tbody>
        </table>

        <div className="mt-2 border-2 border-slate-700 px-2 py-1.5" style={{ background: '#FFF2CC' }}>
          <div>全部を毎日いつもの時間だけ使うと（1日 {fmtNum(r.totalDailyWh, 1)}Wh）</div>
          <div className={`font-bold ${memo ? 'text-[12pt]' : 'text-[16pt]'}`}>{fmtDays(r.days)} もちます</div>
        </div>
        <p className="mt-1.5 text-[8pt]">
          ※同時に使う家電の合計（{r.totalLoad.toLocaleString('ja-JP')}W）が電源の定格出力を超えると使えません。寒さ・経年劣化で使える量は減ります。
        </p>
      </div>

      <div className="print:hidden">
        <AdSlot slot="power-simulator-bottom" label="広告（ツール下部）" />
      </div>

      <ToolScreenshots toolId="power-simulator" />

      <section className="space-y-3 print:hidden" aria-label="関連ツール">
        <h2 className="text-lg font-bold text-slate-800">ほかの便利ツール</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {related.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>

      <ToolSupplement toolId="power-simulator" />

      <Guide />

      {toast && (
        <div role="status" className="fixed left-1/2 top-20 z-40 max-w-[90vw] -translate-x-1/2 rounded-full bg-slate-800 px-5 py-2.5 text-sm text-white shadow-lg print:hidden">
          {toast}
        </div>
      )}
    </div>
  )
}
