import { isValidISO } from '../../lib/isoDate'
import { defaultSettings, type DayType, type WorkSettings } from './calc'

const CODE: Record<DayType, string> = { work: '0', legal: '1', extra: '2' }
const FROM_CODE: Record<string, DayType> = { '0': 'work', '1': 'legal', '2': 'extra' }

/** URLクエリ → 設定（不正値はデフォルト） */
export function parseSettings(sp: URLSearchParams): WorkSettings {
  const s = defaultSettings()
  const fy = Number(sp.get('fy'))
  if (Number.isInteger(fy) && fy >= 1970 && fy <= 2100) s.fy = fy
  const sm = Number(sp.get('sm'))
  if (Number.isInteger(sm) && sm >= 1 && sm <= 12) s.startMonth = sm
  s.title = (sp.get('t') ?? '').slice(0, 60)
  s.dept = (sp.get('d') ?? '').slice(0, 30)
  const h = sp.get('h')
  if (h && Number.isFinite(Number(h))) s.hours = h
  const wd = sp.get('wd')
  if (wd && /^[012]{7}$/.test(wd)) s.weekdays = wd.split('').map((c) => FROM_CODE[c])
  const hol = sp.get('hol')
  if (hol && FROM_CODE[hol]) s.holiday = FROM_CODE[hol]
  s.newYear = sp.get('ny') === '1'
  s.summer = sp.get('su') === '1'
  // 個別設定：ov=20260505-1,20260506-2
  for (const item of (sp.get('ov') ?? '').split(',')) {
    const m = /^(\d{4})(\d{2})(\d{2})-([012])$/.exec(item)
    if (!m) continue
    const iso = `${m[1]}-${m[2]}-${m[3]}`
    if (isValidISO(iso)) s.overrides[iso] = FROM_CODE[m[4]]
  }
  return s
}

/** 設定 → URLクエリ */
export function toSearchParams(s: WorkSettings): URLSearchParams {
  const sp = new URLSearchParams()
  sp.set('fy', String(s.fy))
  sp.set('sm', String(s.startMonth))
  if (s.title.trim()) sp.set('t', s.title)
  if (s.dept.trim()) sp.set('d', s.dept)
  sp.set('h', s.hours)
  sp.set('wd', s.weekdays.map((t) => CODE[t]).join(''))
  sp.set('hol', CODE[s.holiday])
  if (s.newYear) sp.set('ny', '1')
  if (s.summer) sp.set('su', '1')
  const ov = Object.entries(s.overrides)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([iso, t]) => `${iso.replace(/-/g, '')}-${CODE[t]}`)
  if (ov.length) sp.set('ov', ov.join(','))
  return sp
}

/** URLにパラメータが無いときに前回の設定を復元するための保存先（端末内のみ） */
const STORAGE_KEY = 'minitools:work-calendar:v1'

export function loadSaved(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function saveLocal(query: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, query)
  } catch {
    /* プライベートモード等では保存しない */
  }
}
