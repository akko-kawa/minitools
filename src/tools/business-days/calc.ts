/**
 * 営業日計算ロジック（UI非依存）。日付はすべて 'YYYY-MM-DD' 文字列で扱う。
 */
import { WEEKDAYS_JA, addDays, diffDays, formatShort, isValidISO, makeISO, weekday, ymd } from '../../lib/isoDate'
import { HOLIDAY_DATA_RANGE, holidayName, isNewYearPeriod, isSummerPeriod } from '../../lib/jpHolidays'

export { HOLIDAY_DATA_RANGE, holidayName }
const isNewYear = isNewYearPeriod
const isSummer = isSummerPeriod

export interface Settings {
  /** 曜日ごとの休み設定（0=日 … 6=土） */
  off: boolean[]
  /** 日本の祝日（振替休日・国民の休日を含む）を休みにする */
  holidays: boolean
  /** 年末年始 12/29〜1/3 を休みにする */
  newYear: boolean
  /** 夏季休暇 8/13〜8/15 を休みにする */
  summer: boolean
  /** 定休曜日と祝日が重なったときの扱い（SubstituteMode 参照） */
  substitute: SubstituteMode
  /** 独自の休業期間（GW・社内イベント・臨時休業など） */
  custom: CustomPeriod[]
  /** 初日（基準日・開始日）を数えに含める */
  includeFirst: boolean
}

/**
 * 定休曜日と祝日が重なったときの扱い
 * - none : 特別な扱いなし（その日が休みになるだけ）
 * - extra: 重なった分、後ろの最初の営業日も休みにする（振替休日）。
 *          日曜の祝日は法律上の振替休日が祝日データに含まれるため対象外。「祝日を休み」がONのときのみ有効
 * - shift: 祝日は営業し、定休日をその後の最初の営業日にずらす（振替定休日）。理美容院などに多い
 */
export type SubstituteMode = 'none' | 'extra' | 'shift'

export const SUBSTITUTE_OPTIONS: { value: SubstituteMode; label: string; sub: string }[] = [
  { value: 'none', label: '特別な扱いなし', sub: 'その日が休みになるだけ' },
  { value: 'extra', label: '翌営業日も休みにする', sub: '会社の振替休日ルール' },
  { value: 'shift', label: '祝日は営業し、定休日を翌日へずらす', sub: '理美容院・店舗などに多いルール' },
]

export interface CustomPeriod {
  /** 画面上のキー（URLには保存しない） */
  id: string
  /** 'YYYY-MM-DD'。入力途中は空文字もありうる */
  from: string
  to: string
  /** 期間名（例：GW休暇）。空なら「独自休業日」 */
  label: string
  /** 毎年同じ月日をくり返す */
  yearly: boolean
}

export const MAX_CUSTOM_PERIODS = 20

export const DEFAULT_SETTINGS: Settings = {
  off: [true, false, false, false, false, false, true],
  holidays: true,
  newYear: false,
  summer: false,
  substitute: 'none',
  custom: [],
  includeFirst: false,
}

export type OffReason = 'weekly' | 'holiday' | 'newYear' | 'summer' | 'custom' | 'substitute'

export const OFF_REASON_LABEL: Record<OffReason, string> = {
  weekly: '定休曜日',
  holiday: '祝日',
  newYear: '年末年始',
  summer: '夏季休暇',
  custom: '独自の休業期間',
  substitute: '振替休日',
}

/** 開始日・終了日が両方正しく入力された期間だけを返す（逆順なら入れ替え） */
export function validPeriods(s: Settings): (CustomPeriod & { a: string; b: string })[] {
  return s.custom
    .filter((p) => isValidISO(p.from) && isValidISO(p.to))
    .map((p) => (p.from <= p.to ? { ...p, a: p.from, b: p.to } : { ...p, a: p.to, b: p.from }))
}

/** その日が含まれる独自休業期間 */
export function customPeriodOf(iso: string, s: Settings): CustomPeriod | undefined {
  const md = iso.slice(5)
  return validPeriods(s).find(({ a, b, yearly }) => {
    if (!yearly) return iso >= a && iso <= b
    // 毎年くり返し：月日だけで比較（12/28〜1/4 のような年またぎにも対応）
    const ma = a.slice(5)
    const mb = b.slice(5)
    if (diffDays(a, b) >= 365) return true
    return ma <= mb ? md >= ma && md <= mb : md >= ma || md <= mb
  })
}

const customKey = (s: Settings) => validPeriods(s).map((p) => `${p.a}${p.b}${+p.yearly}`).join(',')

/** 実際に効いている振替ルール（extra は「祝日を休み」OFF なら無効） */
export function effectiveSubstitute(s: Settings): SubstituteMode {
  if (s.substitute === 'extra' && !s.holidays) return 'none'
  return s.substitute
}

/** 休み理由の表示名（振替はルールによって呼び方を変える） */
export function reasonLabel(reason: OffReason, s: Settings): string {
  if (reason === 'substitute') return effectiveSubstitute(s) === 'shift' ? '振替定休日' : '振替休日'
  return OFF_REASON_LABEL[reason]
}


/** 振替休日の判定を除いた基本の休み理由 */
function baseOffReason(iso: string, s: Settings): Exclude<OffReason, 'substitute'> | null {
  if (s.off[weekday(iso)]) return 'weekly'
  if (s.holidays && holidayName(iso)) return 'holiday'
  if (s.newYear && isNewYear(iso)) return 'newYear'
  if (s.summer && isSummer(iso)) return 'summer'
  if (s.custom.length && customPeriodOf(iso, s)) return 'custom'
  return null
}

/** 定休曜日に祝日が重なっているか（extra モードでは日曜を除く） */
function isCollision(iso: string, s: Settings, mode: SubstituteMode): boolean {
  const w = weekday(iso)
  if (mode === 'none' || !s.off[w] || !holidayName(iso)) return false
  return mode === 'shift' || w !== 0
}

/** shift モードで「定休日だが祝日なので営業する日」か */
export function isOpenedHoliday(iso: string, s: Settings): boolean {
  return effectiveSubstitute(s) === 'shift' && isCollision(iso, s, 'shift')
}

/** 振替の計算結果を「設定×年」ごとにキャッシュする */
const substituteCache = new Map<string, Map<string, string>>()

/**
 * その年の振替休日／振替定休日の一覧を返す。値は振替元の祝日の日付。
 * 前年12月から順に走査し、重なった数だけ後ろの営業日を休みにする。
 */
function substitutesOfYear(year: number, s: Settings, mode: SubstituteMode): Map<string, string> {
  const key = `${year}|${mode}|${s.off.map(Number).join('')}|${+s.holidays}|${+s.newYear}|${+s.summer}|${customKey(s)}`
  const cached = substituteCache.get(key)
  if (cached) return cached
  const result = new Map<string, string>()
  const pending: string[] = []
  for (let d = makeISO(year - 1, 12, 1); d <= makeISO(year, 12, 31); d = addDays(d, 1)) {
    const collision = isCollision(d, s, mode)
    if (mode === 'shift' && collision) {
      pending.push(d) // 祝日は営業日。定休日は後ろへ送る
    } else if (baseOffReason(d, s)) {
      if (collision) pending.push(d)
    } else if (pending.length) {
      const from = pending.shift()!
      if (d.startsWith(`${year}-`)) result.set(d, from)
    }
  }
  substituteCache.set(key, result)
  return result
}

/** 振替休日／振替定休日なら、振替元の祝日の日付を返す */
export function substituteOf(iso: string, s: Settings): string | undefined {
  const mode = effectiveSubstitute(s)
  if (mode === 'none') return undefined
  return substitutesOfYear(ymd(iso)[0], s, mode).get(iso)
}

/** 休みなら理由を返す（重複する場合は 定休曜日 → 祝日 → 年末年始/夏季 → 振替 の順で1つ） */
export function offReason(iso: string, s: Settings): OffReason | null {
  if (isOpenedHoliday(iso, s)) return null // 定休日と重なった祝日は営業
  const base = baseOffReason(iso, s)
  if (base) return base
  if (substituteOf(iso, s)) return 'substitute'
  return null
}

export const isBusinessDay = (iso: string, s: Settings) => offReason(iso, s) === null

export type CalcError = { error: string }

export interface AddResult {
  result: string
  /** 数えた営業日（結果日を含む） */
  counted: string[]
  /** 基準日から結果日までのカレンダー上の日数（前方向は負） */
  calendarDays: number
  /** 途中で飛ばした休日 */
  skipped: { iso: string; reason: OffReason }[]
}

/**
 * base から n 営業日後（dir=1）／前（dir=-1）の日付。
 * 初日不算入なら base の翌日（前方向は前日）から数え始める。
 */
export function addBusinessDays(base: string, n: number, dir: 1 | -1, s: Settings): AddResult | CalcError {
  if (s.off.every(Boolean)) return { error: 'すべての曜日が休みに設定されているため計算できません。' }
  if (!Number.isInteger(n) || n < 1) return { error: '営業日数は1以上の整数で入力してください。' }

  const counted: string[] = []
  const skipped: AddResult['skipped'] = []
  let d = s.includeFirst ? base : addDays(base, dir)
  // 1週間に最低1営業日はあるので、n×7＋余裕分で必ず終わる
  for (let guard = 0; guard < n * 7 + 400; guard++) {
    const reason = offReason(d, s)
    if (reason) {
      skipped.push({ iso: d, reason })
    } else {
      counted.push(d)
      if (counted.length === n) return { result: d, counted, calendarDays: diffDays(base, d), skipped }
    }
    d = addDays(d, dir)
  }
  return { error: '計算できませんでした。休日の設定を見直してください。' }
}

export interface CountResult {
  /** 実際に数えた期間（初日不算入なら開始日の翌日から） */
  from: string
  to: string
  totalDays: number
  businessDays: number
  offDays: number
  breakdown: Record<OffReason, number>
  /** 期間内の祝日・特別休暇（一覧表示用） */
  specials: { iso: string; label: string }[]
}

export const MAX_RANGE_DAYS = 366 * 30

/** start〜end の期間内の営業日数を数える */
export function countBusinessDays(start: string, end: string, s: Settings): CountResult | CalcError {
  if (diffDays(start, end) < 0) return { error: '終了日は開始日以降の日付にしてください。' }
  if (diffDays(start, end) > MAX_RANGE_DAYS) return { error: '期間は30年以内にしてください。' }
  const from = s.includeFirst ? start : addDays(start, 1)
  const breakdown: Record<OffReason, number> = { weekly: 0, holiday: 0, newYear: 0, summer: 0, custom: 0, substitute: 0 }
  const specials: CountResult['specials'] = []
  let total = 0
  let business = 0
  for (let d = from; diffDays(d, end) >= 0; d = addDays(d, 1)) {
    total++
    const reason = offReason(d, s)
    if (reason) breakdown[reason]++
    else business++
    if (reason && reason !== 'weekly') specials.push({ iso: d, label: offDayLabel(d, reason, s) })
  }
  return { from, to: end, totalDays: total, businessDays: business, offDays: total - business, breakdown, specials }
}

/** 休日1日分の表示名（祝日名や「振替休日（11/3(土)分）」など） */
export function offDayLabel(iso: string, reason: OffReason, s: Settings): string {
  if (reason === 'holiday') return holidayName(iso) ?? '祝日'
  if (reason === 'custom') return customPeriodOf(iso, s)?.label.trim() || '独自休業日'
  if (reason === 'substitute') {
    const from = substituteOf(iso, s)
    const label = reasonLabel(reason, s)
    if (!from) return label
    return effectiveSubstitute(s) === 'shift'
      ? `${label}（${formatShort(from)}の${holidayName(from)}は営業のため）`
      : `${label}（${formatShort(from)}の${holidayName(from)}分）`
  }
  return OFF_REASON_LABEL[reason]
}

/** 「土・日・祝日・年末年始」のような休日設定の要約 */
export function offLabel(s: Settings): string {
  const parts = WEEKDAYS_JA.filter((_, i) => s.off[i])
  // 表示は月曜始まりの方が自然なので 日 を末尾へ
  const ordered = [...parts.filter((w) => w !== '日'), ...parts.filter((w) => w === '日')]
  const mode = effectiveSubstitute(s)
  const extra = [
    s.holidays && '祝日',
    mode === 'extra' && '定休日と重なった祝日の振替',
    mode === 'shift' && '祝日と重なった定休日は翌営業日へ',
    s.newYear && '年末年始',
    s.summer && '夏季休暇',
    validPeriods(s).length > 0 && `独自休業期間${validPeriods(s).length}件`,
  ].filter(Boolean) as string[]
  const all = [...ordered, ...extra]
  return all.length ? all.join('・') : 'なし'
}

export function isDefaultSettings(s: Settings): boolean {
  return (
    s.off.every((v, i) => v === DEFAULT_SETTINGS.off[i]) &&
    s.holidays === DEFAULT_SETTINGS.holidays &&
    s.newYear === DEFAULT_SETTINGS.newYear &&
    s.summer === DEFAULT_SETTINGS.summer &&
    effectiveSubstitute(s) === DEFAULT_SETTINGS.substitute &&
    validPeriods(s).length === 0 &&
    s.includeFirst === DEFAULT_SETTINGS.includeFirst
  )
}

/** 計算条件の注記（デフォルト設定なら空文字） */
export function conditionNote(s: Settings): string {
  if (isDefaultSettings(s)) return ''
  // 独自休業期間は件数ではなく中身を書く（例：GW休暇 4/29(水)〜5/5(火)）
  const periods = validPeriods(s).map(
    (p) => `${p.label.trim() || '独自休業'} ${formatShort(p.a)}〜${formatShort(p.b)}${p.yearly ? '(毎年)' : ''}`,
  )
  const off = [offLabel({ ...s, custom: [] }), ...periods].join('・')
  return `（休日：${off}／初日を${s.includeFirst ? '含める' : '含めない'}）`
}

/** 祝日データの収録範囲外の日付が含まれていれば警告文を返す */
export function rangeWarning(...isos: string[]): string | null {
  const out = isos.some((iso) => {
    const y = ymd(iso)[0]
    return y < HOLIDAY_DATA_RANGE.from || y > HOLIDAY_DATA_RANGE.to
  })
  return out
    ? `祝日データは${HOLIDAY_DATA_RANGE.from}〜${HOLIDAY_DATA_RANGE.to}年に対応しています。範囲外の年は祝日が考慮されません。`
    : null
}
