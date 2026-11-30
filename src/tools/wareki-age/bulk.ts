/**
 * 名簿（生年月日）の一括変換。入力はこの端末内でのみ処理する。
 */
import { ageAt, etoOf, formatWareki, parseDateLoose } from '../../lib/wareki'

export interface BulkRow {
  no: number
  name: string
  /** 元の日付の入力 */
  raw: string
  iso: string | null
  error: string | null
}

export interface BulkResult extends BulkRow {
  seireki: string
  wareki: string
  age: number | null
  eto: string
}

/**
 * 1行1件。「名前[Tab]生年月日」「名前,生年月日」「生年月日」「名前 生年月日」を受け付ける。
 * 2列の場合、日付が1列目にあれば入れ替える。見出し行（氏名・生年月日など）は読み飛ばす。
 */
export function parseBulk(text: string): BulkRow[] {
  const rows: BulkRow[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    let name = ''
    let dateText = line
    const cols = line.includes('\t') ? line.split('\t').map((c) => c.trim()) : line.split(/[,，]/).map((c) => c.trim())
    if (cols.length >= 2) {
      if (parseDateLoose(cols[1]).ok || !parseDateLoose(cols[0]).ok) [name, dateText] = [cols[0], cols[1]]
      else [name, dateText] = [cols[1], cols[0]]
    } else if (!parseDateLoose(line).ok) {
      // 「山田 太郎 1985/5/20」のように末尾が日付の場合
      const m = /^(.+?)\s+(\S+)$/.exec(line)
      if (m && parseDateLoose(m[2]).ok) [name, dateText] = [m[1], m[2]]
    }
    const r = parseDateLoose(dateText)
    // 1件目で日付が読めず「生年月日」「氏名」などを含むなら見出し行とみなす
    if (!r.ok && rows.length === 0 && /生年月日|誕生日|氏名|名前|name|birth/i.test(line)) continue
    rows.push({ no: rows.length + 1, name: name.slice(0, 40), raw: dateText.slice(0, 40), iso: r.ok ? r.iso : null, error: r.ok ? null : r.error })
  }
  return rows
}

export function computeBulk(rows: BulkRow[], base: string): BulkResult[] {
  return rows.map((r) => {
    if (!r.iso) return { ...r, seireki: '', wareki: '', age: null, eto: '' }
    const age = ageAt(r.iso, base)
    const e = etoOf(Number(r.iso.slice(0, 4)))
    return {
      ...r,
      seireki: r.iso.replace(/-/g, '/'),
      wareki: formatWareki(r.iso),
      age,
      eto: `${e.shi}（${e.read}）`,
      error: age === null ? '基準日より後の日付です' : r.error,
    }
  })
}

/** Excel などに貼り戻せるタブ区切りテキスト */
export function bulkTsv(rows: BulkResult[]): string {
  const head = ['No', '氏名', '生年月日（西暦）', '生年月日（和暦）', '満年齢', '干支', 'エラー']
  return [head, ...rows.map((r) => [r.no, r.name, r.seireki, r.wareki, r.age ?? '', r.eto, r.error ? `${r.error}（${r.raw}）` : ''])]
    .map((cols) => cols.join('\t'))
    .join('\n')
}

export const SAMPLE_BULK = [
  '氏名\t生年月日',
  '山田 太郎\t1985/5/20',
  '佐藤 花子\tS62.11.3',
  '鈴木 一郎\t平成元年1月8日',
  '高橋 美咲\t1999-04-01',
  '田中 健\tH12.2.29',
  '伊藤 さくら\t2004年4月2日',
  '渡辺 翔\t昭和64年1月7日',
  '中村 愛\tR1.5.1',
  '小林 誠\t19720815',
  '加藤 結衣\tH32.1.1',
].join('\n')
