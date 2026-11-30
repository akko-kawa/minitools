/**
 * 入学・卒業年度の計算（日本の学校制度：4月1日入学・3月卒業）。
 * 学年は「4月2日〜翌年4月1日生まれ」で1学年。1月1日〜4月1日生まれは「早生まれ」で、前年生まれと同じ学年になる。
 */
import { ymd } from '../../lib/isoDate'
import { formatWarekiYM } from '../../lib/wareki'

export type StageId = 'elem' | 'jhs' | 'hs' | 'jc' | 'univ' | 'grad'

export interface Stage {
  id: StageId
  label: string
  /** 履歴書用の学校名の例 */
  school: string
  years: number
  /** 前の段階（この段階の卒業年に入学する） */
  from: StageId | null
  /** 高校卒業後の浪人年数を入学に加えるか */
  ronin: boolean
  /** 卒業の言い方 */
  finish: '卒業' | '修了'
}

export const STAGES: Stage[] = [
  { id: 'elem', label: '小学校', school: '〇〇市立〇〇小学校', years: 6, from: null, ronin: false, finish: '卒業' },
  { id: 'jhs', label: '中学校', school: '〇〇市立〇〇中学校', years: 3, from: 'elem', ronin: false, finish: '卒業' },
  { id: 'hs', label: '高等学校', school: '〇〇県立〇〇高等学校 普通科', years: 3, from: 'jhs', ronin: false, finish: '卒業' },
  { id: 'jc', label: '短大・専門学校（2年制）', school: '〇〇短期大学 〇〇学科', years: 2, from: 'hs', ronin: true, finish: '卒業' },
  { id: 'univ', label: '大学（4年制）', school: '〇〇大学 〇〇学部 〇〇学科', years: 4, from: 'hs', ronin: true, finish: '卒業' },
  { id: 'grad', label: '大学院（修士課程2年）', school: '〇〇大学大学院 〇〇研究科 修士課程', years: 2, from: 'univ', ronin: false, finish: '修了' },
]

/** 早生まれ（1月1日〜4月1日生まれ） */
export const isHayaumare = (birth: string) => birth.slice(5) <= '04-01'

/** 小学校に入学する年（満6歳になった後の最初の4月1日） */
export const elementaryEntryYear = (birth: string) => ymd(birth)[0] + (isHayaumare(birth) ? 6 : 7)

/** 同じ学年になる生年月日の範囲 */
export function sameGradeRange(birth: string): [string, string] {
  const y = ymd(birth)[0] - (isHayaumare(birth) ? 1 : 0)
  return [`${y}-04-02`, `${y + 1}-04-01`]
}

export interface StageRow {
  stage: Stage
  entryYear: number
  gradYear: number
}

/**
 * @param extra 段階ごとの留年・休学年数（在学期間に加算。後の段階もずれる）
 * @param ronin 高校卒業後の浪人年数（短大・大学の入学に加算）
 */
export function schoolTimeline(birth: string, extra: Partial<Record<StageId, number>>, ronin: number): StageRow[] {
  const rows = new Map<StageId, StageRow>()
  for (const stage of STAGES) {
    const entryYear = stage.from ? rows.get(stage.from)!.gradYear + (stage.ronin ? ronin : 0) : elementaryEntryYear(birth)
    const gradYear = entryYear + stage.years + (extra[stage.id] ?? 0)
    rows.set(stage.id, { stage, entryYear, gradYear })
  }
  return [...rows.values()]
}

export const ymText = (y: number, m: number, era: boolean) => (era ? formatWarekiYM(y, m) : `${y}年${m}月`)

/** 履歴書の学歴欄用テキスト */
export function resumeText(rows: StageRow[], include: Set<StageId>, era: boolean): string {
  const lines = ['学歴']
  for (const r of rows) {
    if (!include.has(r.stage.id)) continue
    lines.push(`${ymText(r.entryYear, 4, era)}　${r.stage.school}　入学`)
    lines.push(`${ymText(r.gradYear, 3, era)}　${r.stage.school}　${r.stage.finish}`)
  }
  return lines.join('\n')
}
