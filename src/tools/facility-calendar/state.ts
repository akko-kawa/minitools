import { isValidISO } from '../../lib/isoDate'
import {
  ALL_WEEKS,
  BG_COLORS,
  AUTHOR_LABELS,
  DEFAULT_FACILITY_LABEL,
  DEFAULT_ROOM_LABEL,
  MAX_MONTHS,
  MAX_SLOTS,
  REST_TYPES,
  TEXT_COLORS,
  defaultSettings,
  type DayType,
  type OnHoliday,
  type RestType,
  type Settings,
} from './calc'

const CODE: Record<DayType, string> = { open: '0', closed: '1', off: '2', other: '3' }
const FROM: Record<string, DayType> = { '0': 'open', '1': 'closed', '2': 'off', '3': 'other' }
const ON_HOLIDAY: OnHoliday[] = ['close', 'shift', 'open']

const int = (v: string | null, min: number, max: number): number | null => {
  if (v === null || v === '') return null
  const n = Number(v)
  return Number.isInteger(n) && n >= min && n <= max ? n : null
}
const inPalette = (v: string, p: { value: string }[]) => p.find((c) => c.value.slice(1) === v.toUpperCase())?.value

/** クエリ → 設定（不正値はデフォルト） */
export function parseSettings(sp: URLSearchParams): Settings {
  const s = defaultSettings()
  s.year = int(sp.get('y'), 1970, 2100) ?? s.year
  s.month = int(sp.get('m'), 1, 12) ?? s.month
  s.count = int(sp.get('n'), 1, MAX_MONTHS) ?? s.count
  if (sp.get('or') === 'p') s.orientation = 'portrait'
  const al = sp.get('al')
  if (al && (AUTHOR_LABELS as readonly string[]).includes(al)) s.authorLabel = al
  if (sp.get('ws') === '1') s.weekStart = 1
  if (sp.get('wa') === '0') s.wareki = false
  if (sp.get('dt') === '0') s.showDate = false
  if (sp.get('tm') === 'merge') s.textMode = 'merge'
  if (sp.get('wc') === '1') s.weekendColor = true
  if (sp.get('hn') === '0') s.showHolidayName = false
  s.title = (sp.get('t') ?? '').slice(0, 40)
  s.facility = (sp.get('f') ?? '').slice(0, 40)
  s.room = (sp.get('r') ?? '').slice(0, 40)
  s.facilityLabel = (sp.get('fl') ?? s.facilityLabel).slice(0, 10)
  s.roomLabel = (sp.get('rl') ?? s.roomLabel).slice(0, 10)
  const slots = sp.getAll('s').slice(0, MAX_SLOTS)
  if (slots.length) s.slots = slots.map((x) => x.slice(0, 10))
  // 曜日ルール：wk=日〜土を「.」区切り。各要素は 種類コード＋第n（例 .112345... = 月曜は毎週休館）
  const wk = sp.get('wk')?.split('.')
  if (wk?.length === 7)
    s.weekly = wk.map((x) => {
      const t = FROM[x[0]]
      return {
        type: t && t !== 'open' ? t : 'closed',
        weeks: ALL_WEEKS.filter((k) => x.slice(1).includes(String(k))),
      }
    })
  const oh = sp.get('oh') as OnHoliday | null
  if (oh && ON_HOLIDAY.includes(oh)) s.onHoliday = oh
  s.holiday = FROM[sp.get('hol') ?? ''] ?? s.holiday
  const ny = /^(\d{2})-(\d)$/.exec(sp.get('ny') ?? '')
  if (sp.get('ny') === '0') s.newYear = false
  else if (ny) {
    s.nyFrom = int(ny[1], 25, 31) ?? s.nyFrom
    s.nyTo = int(ny[2], 1, 7) ?? s.nyTo
  }
  // 表示：st1=背景色-文字色-文字
  for (const t of REST_TYPES) {
    const m = /^([0-9A-F]{6})-([0-9A-F]{6})-(.*)$/i.exec(sp.get(`st${CODE[t]}`) ?? '')
    if (!m) continue
    s.styles[t] = {
      bg: inPalette(m[1], BG_COLORS) ?? s.styles[t].bg,
      color: inPalette(m[2], TEXT_COLORS) ?? s.styles[t].color,
      text: m[3].slice(0, 10),
    }
  }
  for (const item of (sp.get('ov') ?? '').split(',')) {
    const m = /^(\d{4})(\d{2})(\d{2})-([0-3])$/.exec(item)
    if (!m) continue
    const iso = `${m[1]}-${m[2]}-${m[3]}`
    if (isValidISO(iso)) s.overrides[iso] = FROM[m[4]]
  }
  return s
}

/**
 * 設定 → クエリ。
 * forUrl=true（URL用）では施設名・部屋名を入れない（URLはサーバーに届くため）。
 * 作成者名は URL にも端末にも残さない。
 */
export function toSearchParams(s: Settings, forUrl: boolean): URLSearchParams {
  const sp = new URLSearchParams()
  sp.set('y', String(s.year))
  sp.set('m', String(s.month))
  sp.set('n', String(s.count))
  if (s.weekStart) sp.set('ws', '1')
  if (!s.wareki) sp.set('wa', '0')
  if (!s.showDate) sp.set('dt', '0')
  if (s.textMode === 'merge') sp.set('tm', 'merge')
  if (s.weekendColor) sp.set('wc', '1')
  if (s.orientation === 'portrait') sp.set('or', 'p')
  if (s.authorLabel !== AUTHOR_LABELS[0]) sp.set('al', s.authorLabel)
  if (!s.showHolidayName) sp.set('hn', '0')
  if (s.title.trim()) sp.set('t', s.title)
  // 見出しの言葉（「施設名」「場所」など）は名前ではないので URL にも入れる
  if (s.facilityLabel !== DEFAULT_FACILITY_LABEL) sp.set('fl', s.facilityLabel)
  if (s.roomLabel !== DEFAULT_ROOM_LABEL) sp.set('rl', s.roomLabel)
  if (!forUrl) {
    if (s.facility.trim()) sp.set('f', s.facility)
    if (s.room.trim()) sp.set('r', s.room)
  }
  s.slots.forEach((x) => sp.append('s', x))
  sp.set('wk', s.weekly.map((r) => CODE[r.type] + r.weeks.join('')).join('.'))
  sp.set('oh', s.onHoliday)
  sp.set('hol', CODE[s.holiday])
  sp.set('ny', s.newYear ? `${s.nyFrom}-${s.nyTo}` : '0')
  for (const t of REST_TYPES as readonly RestType[]) {
    const st = s.styles[t]
    sp.set(`st${CODE[t]}`, `${st.bg.slice(1)}-${st.color.slice(1)}-${st.text}`)
  }
  const ov = Object.entries(s.overrides)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([iso, t]) => `${iso.replace(/-/g, '')}-${CODE[t]}`)
  if (ov.length) sp.set('ov', ov.join(','))
  return sp
}

const STORAGE_KEY = 'minitools:facility-calendar:v1'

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
