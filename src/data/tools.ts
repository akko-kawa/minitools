import { lazyPage, type PreloadableComponent } from '../lib/lazyPage'

/** カテゴリ定義。ここに追加するとトップページのフィルタボタンが自動で増える */
export const categories = [
  { id: 'event', label: 'イベント・施設', icon: '🎪' },
  { id: 'business', label: '事務・ビジネス', icon: '💼' },
  { id: 'life', label: '暮らし', icon: '🏠' },
  { id: 'hobby', label: '趣味', icon: '🎨' },
] as const

export type CategoryId = (typeof categories)[number]['id']

export interface Tool {
  /** 一意なID（ディレクトリ名と揃える） */
  id: string
  title: string
  /** カード・meta description に使う短い説明 */
  description: string
  category: CategoryId
  /** ルーティングパス（/tools/<id> を推奨） */
  path: string
  /** カードに表示する絵文字アイコン */
  icon: string
  /** 検索用タグ */
  tags: string[]
  /** ツール本体（遅延読込）。App.tsx でルートが自動生成される */
  component: PreloadableComponent
  /** 内容を大きく更新した日（YYYY-MM-DD）。sitemap の lastmod に使う（省略時は publishedAt） */
  updatedAt?: string
  /** 公開日（YYYY-MM-DD）。新着表示などに利用 */
  publishedAt?: string
}

export const tools: Tool[] = [
  {
    id: 'venue-layout',
    title: '会場レイアウト＆収容人数シミュレーター',
    description:
      '部屋の広さと机のサイズから、スクール形式・ロの字・島型・シアター形式の最大収容人数と必要な机・椅子の数を計算し、レイアウト図を作成します。',
    category: 'event',
    path: '/tools/venue-layout',
    icon: '🪑',
    tags: ['会議室', 'セミナー', '収容人数', '座席配置', '長机', 'レイアウト'],
    component: lazyPage(() => import('../tools/venue-layout/VenueLayoutPage')),
    updatedAt: '2026-12-22',
    publishedAt: '2026-11-30',
  },
  {
    id: 'business-days',
    title: '営業日計算',
    description:
      '基準日から「◯営業日後・◯営業日前」の日付や、期間内の営業日数を日本の祝日・振替休日に対応して計算。定休曜日・年末年始・夏季休暇・初日算入の設定やカレンダー表示、結果コピーに対応。',
    category: 'business',
    path: '/tools/business-days',
    icon: '📅',
    tags: ['営業日', '祝日', '締切', '納期', '期限', '逆算', '何日後', '土日祝'],
    component: lazyPage(() => import('../tools/business-days/BusinessDaysPage')),
    updatedAt: '2026-12-22',
    publishedAt: '2026-11-30',
  },
  {
    id: 'work-calendar',
    title: '会社の年間カレンダー作成',
    description:
      '日本の祝日対応の年度勤務カレンダーを作成し、色分け・数式・印刷設定つきのExcel（A4縦1枚）でダウンロード。法定休日・法定外休日の設定、年間就業日数・1ヶ月平均所定労働日数・時間を自動計算。',
    category: 'business',
    path: '/tools/work-calendar',
    icon: '🗓️',
    tags: ['勤務カレンダー', '年間カレンダー', '就業日数', '所定労働時間', '法定休日', 'Excel', '会社カレンダー', '年間休日'],
    component: lazyPage(() => import('../tools/work-calendar/WorkCalendarPage')),
    updatedAt: '2026-12-22',
    publishedAt: '2026-11-30',
  },
  {
    id: 'group-maker',
    title: '班分けメーカー',
    description:
      '名簿をコピペするだけでランダムに班分け。班の数・1班の人数を指定でき、男女や部署などの属性を均等に配分。NGペア指定、手動入れ替え、リーダー選出、Excel・テキスト・印刷に対応。名簿はサーバーに送信されません。',
    category: 'event',
    path: '/tools/group-maker',
    icon: '👥',
    tags: ['班分け', 'グループ分け', 'チーム分け', 'ランダム', 'シャッフル', '研修', 'ワークショップ', '名簿', 'Excel'],
    component: lazyPage(() => import('../tools/group-maker/GroupMakerPage')),
    updatedAt: '2026-12-22',
    publishedAt: '2026-11-30',
  },
  {
    id: 'wareki-age',
    title: '年齢・卒業年度 早見表',
    description:
      '生年月日から和暦・満年齢・数え年・干支・早生まれ・入学卒業年度を計算。履歴書の学歴コピー、明治〜令和の早見表、名簿の生年月日の一括変換とExcel出力に対応。データはサーバーに送信されません。',
    category: 'business',
    path: '/tools/wareki-age',
    icon: '🎂',
    tags: ['和暦', '西暦', '年齢', '早見表', '卒業年度', '入学年度', '履歴書', '学歴', '干支', '早生まれ', '生年月日', '一括変換', 'Excel'],
    component: lazyPage(() => import('../tools/wareki-age/WarekiAgePage')),
    updatedAt: '2026-12-22',
    publishedAt: '2026-11-30',
  },
  {
    id: 'timetable',
    title: '進行表・タイムテーブル作成',
    description:
      '所要時間を入れるだけで開始・終了時刻を自動計算する進行表作成ツール。目標終了時刻との差を表示、並べ替えで自動再計算。時刻が数式で連動するExcel出力、テキストコピー、印刷に対応。',
    category: 'event',
    path: '/tools/timetable',
    icon: '⏱️',
    tags: ['タイムテーブル', '進行表', '式次第', 'タイムスケジュール', '会議', '研修', 'ワークショップ', 'イベント', 'Excel'],
    component: lazyPage(() => import('../tools/timetable/TimetablePage')),
    updatedAt: '2026-12-22',
    publishedAt: '2026-11-30',
  },
  {
    id: 'power-simulator',
    title: 'ポータブル電源の稼働時間計算',
    description:
      'ポータブル電源・モバイルバッテリーで家電が何時間動くか、停電時に何日もつかを計算。mAh→Wh換算、充電残量・変換効率を考慮。家電の電気代（1時間・1日・1ヶ月・1年）も同時計算。Excel・印刷・テキストコピー対応、オフラインでも使えます。',
    category: 'life',
    path: '/tools/power-simulator',
    icon: '🔋',
    tags: ['ポータブル電源', 'モバイルバッテリー', '稼働時間', '電気代', '消費電力', '停電', '防災', 'キャンプ', '車中泊', 'mAh', 'Wh', 'Excel', 'シミュレーター'],
    component: lazyPage(() => import('../tools/power-simulator/PowerSimulatorPage')),
    updatedAt: '2026-12-22',
    publishedAt: '2026-12-01',
  },
  {
    id: 'packing-weight',
    title: '持ち物リスト＆重さ計算',
    description:
      '防災リュック・旅行・キャンプの持ち物リストを作り、合計重量を自動計算。目標重量メーター、カテゴリ別の重さ、重いアイテムTOP5、必須だけの重さを表示。テンプレート、チェックリスト印刷、Excel、テキストコピー対応。オフラインでも使えます。',
    category: 'life',
    path: '/tools/packing-weight',
    icon: '🎒',
    tags: ['防災リュック', '非常持ち出し袋', '持ち物リスト', 'チェックリスト', '重さ', '旅行', 'パッキング', 'キャンプ', '防災グッズ', '避難', 'Excel'],
    component: lazyPage(() => import('../tools/packing-weight/PackingWeightPage')),
    updatedAt: '2026-12-22',
    publishedAt: '2026-12-01',
  },
  {
    id: 'trip-split',
    title: '旅行の割り勘・立替精算',
    description:
      '旅行・遠征・キャンプ・オフ会の立替を最小回数の送金で精算。傾斜割り勘、特定メンバーだけの立替、10円・100円単位の端数処理に対応。1人なら推し活遠征の予算管理に。LINE用テキスト・Excel精算書・印刷対応、オフラインでも使えます。',
    category: 'life',
    path: '/tools/trip-split',
    icon: '💸',
    tags: ['割り勘', '立替', '精算', '旅行', '遠征', '推し活', 'オフ会', '幹事', 'キャンプ', 'BBQ', '傾斜', '予算', 'PayPay', 'LINE', 'Excel', '最小回数'],
    component: lazyPage(() => import('../tools/trip-split/TripSplitPage')),
    updatedAt: '2026-12-22',
    publishedAt: '2026-12-01',
  },
  {
    id: 'world-clock',
    title: '世界時計・時差計算ツール',
    description:
      '日本とニューヨーク・ロンドン・パリ・シンガポールなど世界の主要都市の現在時刻と時差を一覧表示。日時を指定すれば「日本の◯時は現地の何時？」を一括変換し、LINE・メール用にコピー。サマータイム自動対応、登録不要。',
    category: 'business',
    path: '/tools/world-clock',
    icon: '🌏',
    tags: ['世界時計', '時差', '時差計算', '現地時間', '日本時間', 'サマータイム', '夏時間', 'タイムゾーン', '海外', '旅行', 'リモートワーク', '会議', 'ニューヨーク', 'ロンドン', 'ハワイ'],
    component: lazyPage(() => import('../tools/world-clock/WorldClockPage')),
    updatedAt: '2026-12-22',
    publishedAt: '2026-12-12',
  },
  {
    id: 'otoshidama',
    title: 'お年玉計算機',
    description:
      '渡す相手の学年と人数を選ぶだけで、お年玉の総額と、1万円札・5千円札・千円札の新札が何枚必要かを自動計算。学年別の目安金額、ポチ袋ごとの中身の一覧、両替メモのコピー・印刷に対応。',
    category: 'life',
    path: '/tools/otoshidama',
    icon: '🧧',
    tags: ['お年玉', '新札', 'ピン札', '両替', '金種', '枚数', '相場', 'ポチ袋', 'お正月', '年末年始', '総額'],
    component: lazyPage(() => import('../tools/otoshidama/OtoshidamaPage')),
    updatedAt: '2026-12-22',
    publishedAt: '2026-12-20',
  },
  {
    id: 'facility-calendar',
    title: '休館日カレンダー作成',
    description:
      '定休日・祝日・年末年始を設定して、午前・午後・夜間の時間帯枠つき施設利用状況表（月間カレンダー）を作成。祝日と重なったときの振替に対応し、最大24か月分を1か月1シート・A4縦横1枚のExcelで出力します。',
    category: 'event',
    path: '/tools/facility-calendar',
    icon: '🏛️',
    tags: ['休館日', '定休日', '月間カレンダー', '予定表', '施設', '公民館', '会議室', '利用状況', '施設利用状況表', '午前', '午後', '夜間', '祝日', 'A4', 'Excel', 'テンプレート', '印刷'],
    component: lazyPage(() => import('../tools/facility-calendar/FacilityCalendarPage')),
    publishedAt: '2026-12-23',
  },
]

export function getCategoryLabel(id: CategoryId): string {
  return categories.find((c) => c.id === id)?.label ?? id
}
