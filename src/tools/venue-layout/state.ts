import type { LayoutParams, LayoutType } from './calc'

export const LAYOUT_OPTIONS: { value: LayoutType; label: string; sub: string }[] = [
  { value: 'school', label: 'スクール形式', sub: '講義・セミナー' },
  { value: 'hollow', label: 'ロの字型', sub: '会議・討議' },
  { value: 'island', label: '島型', sub: 'グループワーク' },
  { value: 'theater', label: 'シアター形式', sub: '椅子のみ' },
]

export const DESK_PRESETS = [
  { id: '18045', label: '180×45', w: 1.8, d: 0.45 },
  { id: '18060', label: '180×60', w: 1.8, d: 0.6 },
  { id: '15045', label: '150×45', w: 1.5, d: 0.45 },
  { id: 'custom', label: 'カスタム', w: 0, d: 0 },
] as const

export type DeskPresetId = (typeof DESK_PRESETS)[number]['id']

/** フォームの状態（入力途中の値を許すため数値は文字列で保持） */
export interface FormState {
  w: string
  d: string
  layout: LayoutType
  desk: DeskPresetId
  /** カスタム机サイズ（cm） */
  cw: string
  cd: string
  seats: 2 | 3
  front: string
  aisle: string
  /** 配置モード：max=最大収容人数で配置 / target=参加人数を指定して配置 */
  mode: PlacementMode
  /** 参加予定人数（mode=target のとき使用） */
  n: string
}

export type PlacementMode = 'max' | 'target'

export const MODE_OPTIONS: { value: PlacementMode; label: string; sub: string }[] = [
  { value: 'max', label: '最大収容人数で配置', sub: '入るだけ並べる' },
  { value: 'target', label: '参加人数を指定して配置', sub: '必要な分だけ並べる' },
]

export const DEFAULT_FORM: FormState = {
  mode: 'max',
  n: '30',
  w: '12',
  d: '9',
  layout: 'school',
  desk: '18045',
  cw: '180',
  cd: '45',
  seats: 3,
  front: '2',
  aisle: '0.9',
}

const KEYS = ['w', 'd', 'layout', 'desk', 'cw', 'cd', 'seats', 'front', 'aisle', 'mode', 'n'] as const

const isNumStr = (s: string | null): s is string => s !== null && s.trim() !== '' && Number.isFinite(Number(s))

/** URLクエリ → フォーム状態（不正値はデフォルトに置き換え） */
export function parseForm(sp: URLSearchParams): FormState {
  const f: FormState = { ...DEFAULT_FORM }
  for (const k of ['w', 'd', 'cw', 'cd', 'front', 'aisle', 'n'] as const) {
    const v = sp.get(k)
    if (isNumStr(v)) f[k] = v
  }
  const mode = sp.get('mode')
  if (mode === 'max' || mode === 'target') f.mode = mode
  // 人数だけ指定されたURL（?n=30）も指定モードとして扱う
  else if (isNumStr(sp.get('n'))) f.mode = 'target'
  const layout = sp.get('layout')
  if (LAYOUT_OPTIONS.some((o) => o.value === layout)) f.layout = layout as LayoutType
  const desk = sp.get('desk')
  if (DESK_PRESETS.some((p) => p.id === desk)) f.desk = desk as DeskPresetId
  const seats = sp.get('seats')
  if (seats === '2' || seats === '3') f.seats = Number(seats) as 2 | 3
  return f
}

/** フォーム状態 → URLクエリ */
export function toSearchParams(f: FormState): URLSearchParams {
  const sp = new URLSearchParams()
  for (const k of KEYS) {
    if ((k === 'cw' || k === 'cd') && f.desk !== 'custom') continue
    if (k === 'n' && f.mode !== 'target') continue
    sp.set(k, String(f[k]))
  }
  return sp
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const num = (s: string, fallback: number) => (isNumStr(s) ? Number(s) : fallback)

export const LIMITS = {
  room: { min: 1, max: 100 },
  deskCm: { min: 30, max: 400 },
  front: { min: 0, max: 30 },
  aisle: { min: 0.3, max: 5 },
  people: { min: 1, max: 99999 },
}

/** フォーム状態 → 計算用パラメータ（範囲外は丸める） */
export function toParams(f: FormState): LayoutParams {
  const preset = DESK_PRESETS.find((p) => p.id === f.desk) ?? DESK_PRESETS[0]
  const deskW = f.desk === 'custom' ? clamp(num(f.cw, 180), LIMITS.deskCm.min, LIMITS.deskCm.max) / 100 : preset.w
  const deskD = f.desk === 'custom' ? clamp(num(f.cd, 45), LIMITS.deskCm.min, LIMITS.deskCm.max) / 100 : preset.d
  return {
    roomW: clamp(num(f.w, 10), LIMITS.room.min, LIMITS.room.max),
    roomD: clamp(num(f.d, 8), LIMITS.room.min, LIMITS.room.max),
    layout: f.layout,
    deskW,
    deskD,
    seatsPerDesk: f.seats,
    frontSpace: clamp(num(f.front, 2), LIMITS.front.min, LIMITS.front.max),
    aisle: clamp(num(f.aisle, 0.9), LIMITS.aisle.min, LIMITS.aisle.max),
    target: f.mode === 'target' ? Math.round(clamp(num(f.n, 30), LIMITS.people.min, LIMITS.people.max)) : null,
  }
}

export function layoutLabel(t: LayoutType): string {
  return LAYOUT_OPTIONS.find((o) => o.value === t)?.label ?? t
}
