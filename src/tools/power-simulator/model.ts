/**
 * ポータブル電源・モバイルバッテリーの稼働時間＆電気代シミュレーション（UI非依存）。
 * 数値は入力途中の "1." を壊さないよう文字列で保持し、計算時に clamp する。
 */

export type CapMode = 'wh' | 'mah'

export interface Battery {
  id: string
  name: string
  mode: CapMode
  wh: string
  mah: string
  /** 公称電圧（V）。mAh 入力時に使用。モバイルバッテリーは 3.6〜3.7V が一般的 */
  volt: string
  /** 現在の充電残量（%） */
  soc: string
  /** 変換効率（実効係数 %） */
  eff: string
}

export interface Device {
  id: string
  name: string
  watt: string
  /** 1日の使用時間（時間/日） */
  hours: string
  qty: string
  /** スマホ充電（「約◯回充電」を併記する） */
  phone: boolean
}

export interface PowerState {
  batteries: Battery[]
  devices: Device[]
  /** 電気代単価（円/kWh） */
  price: string
}

export const MAX_BATTERIES = 20
export const MAX_DEVICES = 50
export const DEFAULT_VOLT = '3.7'
export const DEFAULT_PRICE = '31'
/** スマホ1回フル充電に必要な電力量の目安（Wh） */
export const PHONE_CHARGE_WH = 12
export const EFF_MIN = 70
export const EFF_MAX = 95

export const newId = () => Math.random().toString(36).slice(2, 10)

export const newBattery = (p: Partial<Battery> = {}): Battery => ({
  id: newId(),
  name: '',
  mode: 'wh',
  wh: '300',
  mah: '10000',
  volt: DEFAULT_VOLT,
  soc: '100',
  eff: '80',
  ...p,
})

export const newDevice = (p: Partial<Device> = {}): Device => ({ id: newId(), name: '', watt: '10', hours: '1', qty: '1', phone: false, ...p })

export interface BatteryPreset {
  label: string
  sub: string
  make: () => Battery
}

export const BATTERY_PRESETS: BatteryPreset[] = [
  { label: '小型モバイルバッテリー', sub: '10,000mAh / 37Wh', make: () => newBattery({ name: 'モバイルバッテリー（10,000mAh）', mode: 'mah', mah: '10000', wh: '37' }) },
  { label: '大容量モバイルバッテリー', sub: '20,000mAh / 74Wh', make: () => newBattery({ name: 'モバイルバッテリー（20,000mAh）', mode: 'mah', mah: '20000', wh: '74' }) },
  { label: '小型ポータブル電源', sub: '300Wh', make: () => newBattery({ name: 'ポータブル電源（300Wh）', wh: '300', mah: '' }) },
  { label: '中型ポータブル電源', sub: '600Wh', make: () => newBattery({ name: 'ポータブル電源（600Wh）', wh: '600', mah: '' }) },
  { label: '大容量ポータブル電源', sub: '1,000Wh', make: () => newBattery({ name: 'ポータブル電源（1,000Wh）', wh: '1000', mah: '' }) },
  { label: '超大容量ポータブル電源', sub: '2,000Wh', make: () => newBattery({ name: 'ポータブル電源（2,000Wh）', wh: '2000', mah: '' }) },
]

export interface DevicePreset {
  icon: string
  name: string
  watt: number
  hours: number
  phone?: boolean
}

export const DEVICE_PRESETS: DevicePreset[] = [
  { icon: '📱', name: 'スマートフォン充電', watt: 12, hours: 1, phone: true },
  { icon: '💡', name: 'LEDランタン・照明', watt: 10, hours: 5 },
  { icon: '📶', name: 'Wi-Fiルーター', watt: 10, hours: 24 },
  { icon: '🌀', name: '扇風機・サーキュレーター', watt: 30, hours: 8 },
  { icon: '💻', name: 'ノートPC', watt: 45, hours: 3 },
  { icon: '🧊', name: '小型・車載冷蔵庫', watt: 50, hours: 24 },
  { icon: '🛏️', name: '電気毛布', watt: 55, hours: 6 },
  { icon: '📺', name: '液晶テレビ', watt: 80, hours: 3 },
  { icon: '♨️', name: '電気ケトル・電子レンジ', watt: 1000, hours: 0.2 },
  { icon: '💨', name: 'ドライヤー', watt: 1200, hours: 0.2 },
]

export const deviceFromPreset = (p: DevicePreset): Device =>
  newDevice({ name: p.name, watt: String(p.watt), hours: String(p.hours), qty: '1', phone: !!p.phone })

/** 文字列 → 数値（範囲外は丸め、不正値は fallback） */
export function num(v: string, min: number, max: number, fallback = 0): number {
  const n = parseFloat(v)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

export interface BatteryCalc {
  rated: number
  soc: number
  eff: number
  usable: number
  mah: number
  volt: number
}

export function calcBattery(b: Battery): BatteryCalc {
  const mah = num(b.mah, 0, 10_000_000)
  const volt = num(b.volt, 1, 60, 3.7)
  const rated = b.mode === 'mah' ? (mah * volt) / 1000 : num(b.wh, 0, 1_000_000)
  const soc = num(b.soc, 0, 100, 100)
  const eff = num(b.eff, EFF_MIN, EFF_MAX, 80)
  return { rated, soc, eff, usable: rated * (soc / 100) * (eff / 100), mah, volt }
}

export interface DeviceCalc {
  watt: number
  hours: number
  qty: number
  /** 使用時の消費電力（W × 台数） */
  load: number
  /** 1日の消費電力量（Wh/日） */
  dailyWh: number
  /** 単体での連続稼働時間（時間）。計算不能なら null */
  runtimeH: number | null
  /** スマホ充電回数（合計） */
  charges: number | null
  costHour: number
  costDay: number
  costMonth: number
}

export interface Summary {
  batteries: BatteryCalc[]
  totalRated: number
  totalUsable: number
  devices: DeviceCalc[]
  price: number
  totalLoad: number
  totalDailyWh: number
  /** 毎日の使い方で何日もつか */
  days: number | null
  costDay: number
  costMonth: number
  costYear: number
}

export function calcAll(s: PowerState): Summary {
  const batteries = s.batteries.map(calcBattery)
  const totalRated = batteries.reduce((a, b) => a + b.rated, 0)
  const totalUsable = batteries.reduce((a, b) => a + b.usable, 0)
  const price = num(s.price, 0, 1000, 31)
  const devices = s.devices.map((d): DeviceCalc => {
    const watt = num(d.watt, 0, 100_000)
    const hours = num(d.hours, 0, 24)
    const qty = Math.round(num(d.qty, 0, 1000, 1))
    const load = watt * qty
    const dailyWh = load * hours
    return {
      watt,
      hours,
      qty,
      load,
      dailyWh,
      runtimeH: load > 0 && totalUsable > 0 ? totalUsable / load : null,
      charges: d.phone && totalUsable > 0 ? totalUsable / PHONE_CHARGE_WH : null,
      costHour: (load / 1000) * price,
      costDay: (dailyWh / 1000) * price,
      costMonth: (dailyWh / 1000) * price * 30,
    }
  })
  const totalLoad = devices.reduce((a, d) => a + d.load, 0)
  const totalDailyWh = devices.reduce((a, d) => a + d.dailyWh, 0)
  const costDay = devices.reduce((a, d) => a + d.costDay, 0)
  return {
    batteries,
    totalRated,
    totalUsable,
    devices,
    price,
    totalLoad,
    totalDailyWh,
    days: totalDailyWh > 0 && totalUsable > 0 ? totalUsable / totalDailyWh : null,
    costDay,
    costMonth: costDay * 30,
    costYear: costDay * 365,
  }
}

const nf0 = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 0 })
const nf1 = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 1 })

/** Wh 表示（100未満は小数1桁まで） */
export const fmtWh = (n: number) => `${(n < 100 ? nf1 : nf0).format(n)}Wh`
export const fmtNum = (n: number, digits = 0) => (digits ? nf1 : nf0).format(n)

/** 円表示（1円未満〜100円未満は小数1桁、それ以上は整数） */
export function fmtYen(n: number): string {
  if (n > 0 && n < 0.1) return '0.1円未満'
  return `${(n < 100 ? nf1 : nf0).format(n)}円`
}

/** 時間 → 「◯時間◯分」（48時間以上は「（約◯日）」を併記） */
export function fmtDuration(h: number | null): string {
  if (h === null || !Number.isFinite(h)) return '—'
  const totalMin = Math.round(h * 60)
  if (totalMin < 1) return '1分未満'
  const hh = Math.floor(totalMin / 60)
  const mm = totalMin % 60
  const base = hh === 0 ? `${mm}分` : mm === 0 ? `${nf0.format(hh)}時間` : `${nf0.format(hh)}時間${mm}分`
  return h >= 48 ? `${base}（約${nf1.format(h / 24)}日）` : base
}

/** 日数 → 「約◯日（◯時間）」 */
export function fmtDays(days: number | null): string {
  if (days === null || !Number.isFinite(days)) return '—'
  const h = days * 24
  if (days < 1) return `約${fmtDuration(h)}`
  return `約${nf1.format(Math.floor(days * 10) / 10)}日（${nf0.format(Math.floor(h))}時間）`
}

export const fmtCharges = (n: number | null, qty = 1) => {
  if (n === null) return ''
  const total = Math.floor(n)
  return qty > 1 ? `約${nf0.format(total)}回充電（1台あたり約${nf0.format(Math.floor(n / qty))}回）` : `約${nf0.format(total)}回充電`
}

export const batteryLabel = (b: Battery, i: number) => b.name.trim() || `バッテリー${i + 1}`
export const deviceLabel = (d: Device, i: number) => d.name.trim() || `家電${i + 1}`

/** LINE・メモアプリ用のテキスト */
export function summaryText(s: PowerState, today: string): string {
  const r = calcAll(s)
  const lines: string[] = [`【停電時の電源 稼働目安】${today}`, '']
  lines.push(`■ 手持ちバッテリー（定格 合計${fmtWh(r.totalRated)}／実際に使える目安 ${fmtWh(r.totalUsable)}）`)
  s.batteries.forEach((b, i) => {
    const c = r.batteries[i]
    const cap = b.mode === 'mah' ? `${fmtNum(c.mah)}mAh（${fmtWh(c.rated)}）` : fmtWh(c.rated)
    lines.push(`・${batteryLabel(b, i)}：${cap} 残量${fmtNum(c.soc)}%・効率${fmtNum(c.eff)}% → ${fmtWh(c.usable)}`)
  })
  if (!s.batteries.length) lines.push('・（未登録）')
  lines.push('', '■ 家電ごとの連続稼働時間（その家電だけを使った場合）')
  s.devices.forEach((d, i) => {
    const c = r.devices[i]
    const ch = c.charges !== null ? `／${fmtCharges(c.charges, c.qty)}` : ''
    lines.push(`・${deviceLabel(d, i)} ${fmtNum(c.watt)}W×${c.qty}台：${fmtDuration(c.runtimeH)}${ch}`)
  })
  if (!s.devices.length) lines.push('・（未登録）')
  lines.push('', '■ 全部を毎日いつもの時間だけ使った場合')
  lines.push(`1日の消費電力量 ${fmtWh(r.totalDailyWh)} → ${fmtDays(r.days)}もちます`)
  lines.push('', `■ 普段の電気代の目安（${fmtNum(r.price, 1)}円/kWh）`)
  lines.push(`1日 ${fmtYen(r.costDay)}／1ヶ月 ${fmtYen(r.costMonth)}／1年 ${fmtYen(r.costYear)}`)
  lines.push('', '※変換効率・残量を考慮した目安です。気温や機器によって変わります。')
  return lines.join('\n')
}

/** localStorage から読み込んだ値を検証・整形 */
export function sanitize(raw: unknown): PowerState | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const str = (v: unknown, d: string, max = 20) => (typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' ? String(v) : d)
  if (!Array.isArray(o.batteries) || !Array.isArray(o.devices)) return null
  const batteries = o.batteries.slice(0, MAX_BATTERIES).map((x): Battery => {
    const b = (x ?? {}) as Record<string, unknown>
    return {
      id: str(b.id, newId()) || newId(),
      name: str(b.name, '', 60),
      mode: b.mode === 'mah' ? 'mah' : 'wh',
      wh: str(b.wh, ''),
      mah: str(b.mah, ''),
      volt: str(b.volt, DEFAULT_VOLT),
      soc: str(b.soc, '100'),
      eff: str(b.eff, '80'),
    }
  })
  const devices = o.devices.slice(0, MAX_DEVICES).map((x): Device => {
    const d = (x ?? {}) as Record<string, unknown>
    return {
      id: str(d.id, newId()) || newId(),
      name: str(d.name, '', 60),
      watt: str(d.watt, ''),
      hours: str(d.hours, ''),
      qty: str(d.qty, '1'),
      phone: d.phone === true,
    }
  })
  return { batteries, devices, price: str(o.price, DEFAULT_PRICE) }
}

export function initialState(): PowerState {
  return {
    batteries: [BATTERY_PRESETS[3].make()],
    devices: [DEVICE_PRESETS[0], DEVICE_PRESETS[1], DEVICE_PRESETS[2], DEVICE_PRESETS[5]].map(deviceFromPreset),
    price: DEFAULT_PRICE,
  }
}
