import { lazyPage, type PreloadableComponent } from '../lib/lazyPage'

/**
 * 読み物（/guides/<slug>）の登録簿。ここに1件追加すると
 * 一覧ページ・トップ・ルーティング・事前生成・sitemap.xml に反映される。
 */
export interface Guide {
  slug: string
  /** 見出し（h1）。検索用タイトルは各ページの usePageMeta で付ける */
  title: string
  /** 一覧カード・meta description 用の説明 */
  description: string
  path: string
  icon: string
  /** 本文で使っているツールの id（ツールページの「関連する読み物」にも出る） */
  tools: string[]
  component: PreloadableComponent
  publishedAt: string
  /** 内容を更新した日。更新していなければ書かない */
  updatedAt?: string
}

export const guides: Guide[] = [
  {
    slug: 'meeting-room-capacity',
    title: '会議室に何人入る？ 広さ別・レイアウト別の収容人数',
    description:
      '30㎡〜216㎡の6つの部屋について、スクール形式・ロの字・島型・シアター形式で何人座れるかを実際に計算して比較。机の向きや通路幅で人数がどれだけ変わるかも図表で紹介します。',
    path: '/guides/meeting-room-capacity',
    icon: '🪑',
    tools: ['venue-layout'],
    component: lazyPage(() => import('../guides/meeting-room-capacity/MeetingRoomCapacity')),
    publishedAt: '2026-12-22',
  },
  {
    slug: 'annual-holiday-calendar',
    title: '会社の年間カレンダーの作り方と、年間休日数の決め方',
    description:
      '2027年の祝日をもとに、土日祝休み・年末年始と夏季休暇あり・祝日出勤など4つのパターンの年間休日数と就業日数を計算。労働基準法の考え方と、厚生労働省の調査による平均休日数もあわせて紹介します。',
    path: '/guides/annual-holiday-calendar',
    icon: '🗓️',
    tools: ['work-calendar', 'business-days'],
    component: lazyPage(() => import('../guides/annual-holiday-calendar/AnnualHolidayCalendar')),
    publishedAt: '2026-12-22',
  },
  {
    slug: 'deadline-business-days',
    title: '「締切の3日前」が土日のときの数え方',
    description:
      '「3日前」と「3営業日前」はどれだけずれるのか。2027年のGW・成人の日・春分の日などの実例で計算し、土日祝にぶつかったときの前倒しの考え方と、民法の期間の数え方をまとめました。',
    path: '/guides/deadline-business-days',
    icon: '📅',
    tools: ['business-days', 'work-calendar'],
    component: lazyPage(() => import('../guides/deadline-business-days/DeadlineBusinessDays')),
    publishedAt: '2026-12-22',
  },
  {
    slug: 'training-event-prep',
    title: '研修・イベントの準備の流れ（会場→班分け→進行表）',
    description:
      '24人・3時間のグループワーク研修を例に、会場の広さの確認、部署が偏らない班分け、時刻が合う進行表づくりまでを順番に解説。準備のスケジュール表と、各段階で実際に計算した結果を載せています。',
    path: '/guides/training-event-prep',
    icon: '📋',
    tools: ['venue-layout', 'group-maker', 'timetable'],
    component: lazyPage(() => import('../guides/training-event-prep/TrainingEventPrep')),
    publishedAt: '2026-12-22',
  },
]

export const guidesForTool = (toolId: string) => guides.filter((g) => g.tools.includes(toolId))
