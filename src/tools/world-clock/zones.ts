/** 世界時計で選べる都市（IANAタイムゾーン）。時差・サマータイムは Intl.DateTimeFormat が自動で計算する */

export const REGIONS = ['アジア', 'オセアニア', 'ヨーロッパ', '北米', '中南米', '中東・アフリカ', 'その他'] as const
export type Region = (typeof REGIONS)[number]

export interface City {
  /** 保存・URL用のID。カタログ外のタイムゾーンは 'tz:Area/City' */
  id: string
  name: string
  country: string
  tz: string
  region: Region
  /** 検索用（英語名など） */
  en: string
}

type Row = [id: string, name: string, country: string, tz: string, region: Region, en: string]

const ROWS: Row[] = [
  ['tokyo', '東京', '日本', 'Asia/Tokyo', 'アジア', 'tokyo japan'],
  ['seoul', 'ソウル', '韓国', 'Asia/Seoul', 'アジア', 'seoul korea'],
  ['beijing', '北京・上海', '中国', 'Asia/Shanghai', 'アジア', 'beijing shanghai china'],
  ['hong-kong', '香港', '中国', 'Asia/Hong_Kong', 'アジア', 'hong kong'],
  ['taipei', '台北', '台湾', 'Asia/Taipei', 'アジア', 'taipei taiwan'],
  ['manila', 'マニラ', 'フィリピン', 'Asia/Manila', 'アジア', 'manila philippines'],
  ['bangkok', 'バンコク', 'タイ', 'Asia/Bangkok', 'アジア', 'bangkok thailand'],
  ['ho-chi-minh', 'ホーチミン・ハノイ', 'ベトナム', 'Asia/Ho_Chi_Minh', 'アジア', 'ho chi minh hanoi vietnam'],
  ['singapore', 'シンガポール', 'シンガポール', 'Asia/Singapore', 'アジア', 'singapore'],
  ['kuala-lumpur', 'クアラルンプール', 'マレーシア', 'Asia/Kuala_Lumpur', 'アジア', 'kuala lumpur malaysia'],
  ['jakarta', 'ジャカルタ', 'インドネシア', 'Asia/Jakarta', 'アジア', 'jakarta indonesia'],
  ['bali', 'バリ島（デンパサール）', 'インドネシア', 'Asia/Makassar', 'アジア', 'bali denpasar indonesia'],
  ['delhi', 'ニューデリー・ムンバイ', 'インド', 'Asia/Kolkata', 'アジア', 'new delhi mumbai bangalore india'],
  ['dhaka', 'ダッカ', 'バングラデシュ', 'Asia/Dhaka', 'アジア', 'dhaka bangladesh'],
  ['kathmandu', 'カトマンズ', 'ネパール', 'Asia/Kathmandu', 'アジア', 'kathmandu nepal'],
  ['ulaanbaatar', 'ウランバートル', 'モンゴル', 'Asia/Ulaanbaatar', 'アジア', 'ulaanbaatar mongolia'],

  ['sydney', 'シドニー', 'オーストラリア', 'Australia/Sydney', 'オセアニア', 'sydney australia'],
  ['melbourne', 'メルボルン', 'オーストラリア', 'Australia/Melbourne', 'オセアニア', 'melbourne australia'],
  ['brisbane', 'ブリスベン', 'オーストラリア', 'Australia/Brisbane', 'オセアニア', 'brisbane australia'],
  ['perth', 'パース', 'オーストラリア', 'Australia/Perth', 'オセアニア', 'perth australia'],
  ['auckland', 'オークランド', 'ニュージーランド', 'Pacific/Auckland', 'オセアニア', 'auckland new zealand'],
  ['guam', 'グアム', 'アメリカ領', 'Pacific/Guam', 'オセアニア', 'guam saipan'],

  ['london', 'ロンドン', 'イギリス', 'Europe/London', 'ヨーロッパ', 'london uk united kingdom england'],
  ['paris', 'パリ', 'フランス', 'Europe/Paris', 'ヨーロッパ', 'paris france'],
  ['berlin', 'ベルリン', 'ドイツ', 'Europe/Berlin', 'ヨーロッパ', 'berlin frankfurt munich germany'],
  ['rome', 'ローマ', 'イタリア', 'Europe/Rome', 'ヨーロッパ', 'rome milan italy'],
  ['madrid', 'マドリード', 'スペイン', 'Europe/Madrid', 'ヨーロッパ', 'madrid barcelona spain'],
  ['amsterdam', 'アムステルダム', 'オランダ', 'Europe/Amsterdam', 'ヨーロッパ', 'amsterdam netherlands'],
  ['zurich', 'チューリッヒ', 'スイス', 'Europe/Zurich', 'ヨーロッパ', 'zurich geneva switzerland'],
  ['vienna', 'ウィーン', 'オーストリア', 'Europe/Vienna', 'ヨーロッパ', 'vienna austria'],
  ['stockholm', 'ストックホルム', 'スウェーデン', 'Europe/Stockholm', 'ヨーロッパ', 'stockholm sweden'],
  ['helsinki', 'ヘルシンキ', 'フィンランド', 'Europe/Helsinki', 'ヨーロッパ', 'helsinki finland'],
  ['athens', 'アテネ', 'ギリシャ', 'Europe/Athens', 'ヨーロッパ', 'athens greece'],
  ['lisbon', 'リスボン', 'ポルトガル', 'Europe/Lisbon', 'ヨーロッパ', 'lisbon portugal'],
  ['moscow', 'モスクワ', 'ロシア', 'Europe/Moscow', 'ヨーロッパ', 'moscow russia'],

  ['new-york', 'ニューヨーク', 'アメリカ', 'America/New_York', '北米', 'new york nyc washington boston usa america eastern'],
  ['chicago', 'シカゴ', 'アメリカ', 'America/Chicago', '北米', 'chicago dallas houston usa america central'],
  ['denver', 'デンバー', 'アメリカ', 'America/Denver', '北米', 'denver usa america mountain'],
  ['phoenix', 'フェニックス', 'アメリカ', 'America/Phoenix', '北米', 'phoenix arizona usa america'],
  ['los-angeles', 'ロサンゼルス・サンフランシスコ', 'アメリカ', 'America/Los_Angeles', '北米', 'los angeles san francisco seattle las vegas usa america pacific'],
  ['anchorage', 'アンカレッジ', 'アメリカ', 'America/Anchorage', '北米', 'anchorage alaska usa'],
  ['honolulu', 'ホノルル', 'アメリカ（ハワイ）', 'Pacific/Honolulu', '北米', 'honolulu hawaii usa'],
  ['toronto', 'トロント', 'カナダ', 'America/Toronto', '北米', 'toronto montreal canada'],
  ['vancouver', 'バンクーバー', 'カナダ', 'America/Vancouver', '北米', 'vancouver canada'],

  ['mexico-city', 'メキシコシティ', 'メキシコ', 'America/Mexico_City', '中南米', 'mexico city'],
  ['sao-paulo', 'サンパウロ', 'ブラジル', 'America/Sao_Paulo', '中南米', 'sao paulo rio brazil'],
  ['buenos-aires', 'ブエノスアイレス', 'アルゼンチン', 'America/Argentina/Buenos_Aires', '中南米', 'buenos aires argentina'],
  ['lima', 'リマ', 'ペルー', 'America/Lima', '中南米', 'lima peru'],
  ['santiago', 'サンティアゴ', 'チリ', 'America/Santiago', '中南米', 'santiago chile'],

  ['dubai', 'ドバイ', 'アラブ首長国連邦', 'Asia/Dubai', '中東・アフリカ', 'dubai abu dhabi uae'],
  ['riyadh', 'リヤド', 'サウジアラビア', 'Asia/Riyadh', '中東・アフリカ', 'riyadh saudi arabia'],
  ['istanbul', 'イスタンブール', 'トルコ', 'Europe/Istanbul', '中東・アフリカ', 'istanbul turkey'],
  ['tel-aviv', 'テルアビブ', 'イスラエル', 'Asia/Jerusalem', '中東・アフリカ', 'tel aviv jerusalem israel'],
  ['cairo', 'カイロ', 'エジプト', 'Africa/Cairo', '中東・アフリカ', 'cairo egypt'],
  ['nairobi', 'ナイロビ', 'ケニア', 'Africa/Nairobi', '中東・アフリカ', 'nairobi kenya'],
  ['lagos', 'ラゴス', 'ナイジェリア', 'Africa/Lagos', '中東・アフリカ', 'lagos nigeria'],
  ['johannesburg', 'ヨハネスブルグ', '南アフリカ', 'Africa/Johannesburg', '中東・アフリカ', 'johannesburg cape town south africa'],

  ['utc', '協定世界時（UTC）', 'UTC / GMT', 'Etc/UTC', 'その他', 'utc gmt coordinated universal time'],
]

export const CITIES: City[] = ROWS.map(([id, name, country, tz, region, en]) => ({ id, name, country, tz, region, en }))
const BY_ID = new Map(CITIES.map((c) => [c.id, c]))

export const HOME_ID = 'tokyo'
export const HOME: City = BY_ID.get(HOME_ID)!
export const DEFAULT_IDS = ['new-york', 'london', 'paris', 'singapore', 'sydney', 'honolulu']
export const MAX_CITIES = 24

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

/** ID から都市を引く。'tz:Europe/Dublin' のようなカタログ外のタイムゾーンも扱う */
export function cityById(id: string): City | null {
  const c = BY_ID.get(id)
  if (c) return c
  if (id.startsWith('tz:')) {
    const tz = id.slice(3)
    if (!isValidTimeZone(tz)) return null
    const name = tz.split('/').pop()!.replace(/_/g, ' ')
    return { id, name, country: tz, tz, region: 'その他', en: tz.toLowerCase() }
  }
  return null
}

/** ブラウザが知っている全 IANA タイムゾーン（カタログに無い地域の検索用） */
function allTimeZones(): string[] {
  try {
    const f = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf
    return f ? f('timeZone') : []
  } catch {
    return []
  }
}

/** 都市名・国名・英語名・タイムゾーン名で検索 */
export function searchCities(query: string, exclude: Set<string>, limit = 8): City[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const hits = CITIES.filter(
    (c) => !exclude.has(c.id) && (c.name.includes(q) || c.country.includes(q) || c.en.includes(q) || c.tz.toLowerCase().includes(q)),
  )
  if (hits.length < limit) {
    const known = new Set(CITIES.map((c) => c.tz))
    for (const tz of allTimeZones()) {
      if (hits.length >= limit) break
      const id = `tz:${tz}`
      if (known.has(tz) || exclude.has(id) || !tz.toLowerCase().replace(/_/g, ' ').includes(q)) continue
      const c = cityById(id)
      if (c) hits.push(c)
    }
  }
  return hits.slice(0, limit)
}
