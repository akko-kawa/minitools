import { addDays, isValidISO, todayISO } from '../../lib/isoDate'
import { DEFAULT_SETTINGS, MAX_CUSTOM_PERIODS, type CustomPeriod, type Settings } from './calc'

let periodSeq = 0
/** 独自休業期間を1件作る（id は画面上のキー用） */
export function newPeriod(p: Partial<Omit<CustomPeriod, 'id'>> = {}): CustomPeriod {
  return { id: `p${++periodSeq}`, from: '', to: '', label: '', yearly: false, ...p }
}

/** URL用：'2026-04-29_2026-05-05_0_GW休暇' 形式 */
const encodePeriod = (p: CustomPeriod) => `${p.from}_${p.to}_${p.yearly ? 1 : 0}_${p.label}`
function decodePeriod(v: string): CustomPeriod | null {
  const [from, to, yearly, ...label] = v.split('_')
  if (!isValidISO(from) || !isValidISO(to)) return null
  return newPeriod({ from, to, yearly: yearly === '1', label: label.join('_').slice(0, 40) })
}

export type Tab = 'add' | 'count'
export type Direction = 'after' | 'before'

export const TAB_OPTIONS: { value: Tab; label: string; sub: string }[] = [
  { value: 'add', label: '営業日の加算・逆算', sub: '◯営業日後／前は何日？' },
  { value: 'count', label: '期間内の営業日数', sub: '◯日〜◯日は何営業日？' },
]

/** フォームの状態（入力途中を許すため数値・日付は文字列で保持） */
export interface FormState {
  tab: Tab
  base: string
  n: string
  dir: Direction
  start: string
  end: string
  settings: Settings
}

export function defaultForm(): FormState {
  const today = todayISO()
  return {
    tab: 'add',
    base: today,
    n: '5',
    dir: 'after',
    start: today,
    end: addDays(today, 30),
    settings: { ...DEFAULT_SETTINGS, off: [...DEFAULT_SETTINGS.off], custom: [] },
  }
}

const flag = (v: string | null, fallback: boolean) => (v === '1' ? true : v === '0' ? false : fallback)

/** URLクエリ → フォーム状態（不正値はデフォルト） */
export function parseForm(sp: URLSearchParams): FormState {
  const f = defaultForm()
  const tab = sp.get('tab')
  if (tab === 'add' || tab === 'count') f.tab = tab
  for (const k of ['base', 'start', 'end'] as const) {
    const v = sp.get(k)
    if (isValidISO(v)) f[k] = v
  }
  const n = sp.get('n')
  if (n && /^\d{1,4}$/.test(n)) f.n = n
  const dir = sp.get('dir')
  if (dir === 'after' || dir === 'before') f.dir = dir
  const off = sp.get('off')
  if (off && /^[01]{7}$/.test(off)) f.settings.off = off.split('').map((c) => c === '1')
  f.settings.holidays = flag(sp.get('hol'), f.settings.holidays)
  f.settings.newYear = flag(sp.get('ny'), f.settings.newYear)
  f.settings.summer = flag(sp.get('sm'), f.settings.summer)
  // sub=1: 翌営業日も休み / sub=2: 祝日営業・定休日を翌日へ
  const sub = sp.get('sub')
  if (sub === '1') f.settings.substitute = 'extra'
  else if (sub === '2') f.settings.substitute = 'shift'
  f.settings.includeFirst = flag(sp.get('first'), f.settings.includeFirst)
  f.settings.custom = sp
    .getAll('hp')
    .map(decodePeriod)
    .filter((p): p is CustomPeriod => p !== null)
    .slice(0, MAX_CUSTOM_PERIODS)
  return f
}

/** フォーム状態 → URLクエリ（使っていないタブの値は省く） */
export function toSearchParams(f: FormState): URLSearchParams {
  const sp = new URLSearchParams()
  sp.set('tab', f.tab)
  if (f.tab === 'add') {
    sp.set('base', f.base)
    sp.set('n', f.n)
    sp.set('dir', f.dir)
  } else {
    sp.set('start', f.start)
    sp.set('end', f.end)
  }
  const s = f.settings
  sp.set('off', s.off.map((v) => (v ? '1' : '0')).join(''))
  sp.set('hol', s.holidays ? '1' : '0')
  if (s.newYear) sp.set('ny', '1')
  if (s.summer) sp.set('sm', '1')
  if (s.substitute !== 'none') sp.set('sub', s.substitute === 'extra' ? '1' : '2')
  if (s.includeFirst) sp.set('first', '1')
  // 入力途中（日付が未入力）の期間は保存しない
  for (const p of s.custom) if (isValidISO(p.from) && isValidISO(p.to)) sp.append('hp', encodePeriod(p))
  return sp
}
