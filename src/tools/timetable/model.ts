/**
 * タイムテーブル（進行表）のデータ構造と時刻計算（UI非依存）。
 * 時刻は「0:00 からの経過分」で扱い、24時を超えても計算できる。
 */
import { formatJa, isValidISO } from '../../lib/isoDate'

export type Kind = 'main' | 'break' | 'prep'

export const KIND_OPTIONS: { value: Kind; label: string }[] = [
  { value: 'main', label: '進行（通常）' },
  { value: 'break', label: '休憩・換気' },
  { value: 'prep', label: '準備・転換' },
]

export interface Row {
  id: string
  /** 所要時間（分）。入力途中を許すため文字列 */
  min: string
  kind: Kind
  title: string
  owner: string
  note: string
}

export interface Timetable {
  title: string
  /** 開催日 'YYYY-MM-DD'（任意） */
  date: string
  venue: string
  /** 開始時刻 'HH:MM' */
  start: string
  /** 目標終了時刻 'HH:MM'（任意） */
  targetEnd: string
  rows: Row[]
}

export const MAX_ROWS = 100
export const newId = () => Math.random().toString(36).slice(2, 10)
export const newRow = (p: Partial<Row> = {}): Row => ({ id: newId(), min: '10', kind: 'main', title: '', owner: '', note: '', ...p })

export function parseHM(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(s)
  if (!m) return null
  const h = Number(m[1])
  const mi = Number(m[2])
  return h < 24 && mi < 60 ? h * 60 + mi : null
}

/** 所要時間（分）。不正値は0、上限は24時間 */
export function minutesOf(r: Row): number {
  const n = Math.floor(Number(r.min))
  return Number.isFinite(n) ? Math.min(1440, Math.max(0, n)) : 0
}

export interface TimedRow extends Row {
  minutes: number
  startMin: number
  endMin: number
}

export function computeTimes(t: Timetable) {
  const startMin = parseHM(t.start) ?? 0
  let cur = startMin
  const rows: TimedRow[] = t.rows.map((r) => {
    const minutes = minutesOf(r)
    const row = { ...r, minutes, startMin: cur, endMin: cur + minutes }
    cur += minutes
    return row
  })
  return { rows, startMin, endMin: cur, total: cur - startMin }
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 13:05 形式。24時以降は「翌01:30」、48時以降は「+2日 01:30」 */
export function fmtTime(min: number): string {
  const day = Math.floor(min / 1440)
  const m = ((min % 1440) + 1440) % 1440
  const hm = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
  return day === 0 ? hm : day === 1 ? `翌${hm}` : `+${day}日 ${hm}`
}

/** 180 → 3時間00分 / 45 → 45分 */
export const fmtDur = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}時間${pad(min % 60)}分` : `${min}分`)

/** 目標終了時刻との差（分）。正＝余裕、負＝オーバー。目標未設定なら null */
export function targetDiff(t: Timetable, endMin: number): number | null {
  const target = parseHM(t.targetEnd)
  if (target === null) return null
  const startMin = parseHM(t.start) ?? 0
  // 目標が開始より前の時刻なら翌日とみなす（例：22:00開始→01:00終了）
  return (target < startMin ? target + 1440 : target) - endMin
}

export function dateLabel(t: Timetable): string {
  return isValidISO(t.date) ? formatJa(t.date) : ''
}

/** メール・チャット用テキスト（detailed=false で担当・備考を省く） */
export function timetableText(t: Timetable, detailed: boolean): string {
  const { rows, startMin, endMin, total } = computeTimes(t)
  const lines: string[] = []
  if (t.title.trim()) lines.push(`【${t.title.trim()}】`)
  const meta = [dateLabel(t), t.venue.trim() && `会場：${t.venue.trim()}`].filter(Boolean).join('　')
  if (meta) lines.push(meta)
  lines.push(`${fmtTime(startMin)}〜${fmtTime(endMin)}（合計${total}分）`, '')
  for (const r of rows) {
    const extra = detailed ? `${r.owner.trim() ? `【担当：${r.owner.trim()}】` : ''}${r.note.trim() ? `※${r.note.trim()}` : ''}` : ''
    lines.push(`${fmtTime(r.startMin)}〜${fmtTime(r.endMin)}（${r.minutes}分）${r.title.trim() || '（未入力）'}${extra}`)
  }
  return lines.join('\n')
}

/** localStorage から読んだ値を検証して Timetable に整える */
export function sanitize(v: unknown): Timetable | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const str = (x: unknown, max = 200) => (typeof x === 'string' ? x.slice(0, max) : '')
  if (!Array.isArray(o.rows)) return null
  const rows = o.rows.slice(0, MAX_ROWS).map((r: Record<string, unknown>) =>
    newRow({
      min: str(r?.min, 5) || '0',
      kind: r?.kind === 'break' || r?.kind === 'prep' ? r.kind : 'main',
      title: str(r?.title),
      owner: str(r?.owner, 60),
      note: str(r?.note, 300),
    }),
  )
  return { title: str(o.title, 80), date: str(o.date, 10), venue: str(o.venue, 80), start: str(o.start, 5) || '13:00', targetEnd: str(o.targetEnd, 5), rows }
}
