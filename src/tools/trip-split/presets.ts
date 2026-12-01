/** シチュエーション別のサンプル（読み込むたびに新しいIDを振る） */
import { newEvent, newExpense, newMember, type CatId, type Member, type TripEvent } from './model'

/** [項目名, カテゴリ, 金額, 立替者の番号, 負担対象の番号（省略＝全員）, メモ] */
type Row = [string, CatId, number, number, number[] | null, string?]

function build(name: string, budget: number, members: [string, string][], rows: Row[], rounding: TripEvent['rounding'] = '1'): Omit<TripEvent, 'id'> {
  const ms: Member[] = members.map(([n, w]) => newMember({ name: n, weight: w }))
  const expenses = rows.map(([n, cat, amt, payer, targets, note]) =>
    newExpense({
      name: n,
      cat,
      amount: String(amt),
      payerId: ms[payer].id,
      all: targets === null,
      targets: targets ? targets.map((i) => ms[i].id) : [],
      note: note ?? '',
    }),
  )
  const { id: _, ...rest } = newEvent({ name, budget: String(budget), members: ms, expenses, rounding })
  void _
  return rest
}

export interface Preset {
  id: string
  icon: string
  label: string
  make: () => Omit<TripEvent, 'id'>
}

export const PRESETS: Preset[] = [
  {
    id: 'oshi',
    icon: '🎤',
    label: '推し活・ライブ遠征（1人・予算管理）',
    make: () =>
      build('ライブ遠征（大阪公演）', 60000, [['自分', '1']], [
        ['新幹線（往復）', 'transport', 29000, 0, null, 'EX早特'],
        ['ホテル（1泊）', 'hotel', 9800, 0, null],
        ['ライブチケット', 'ticket', 11000, 0, null, '発券手数料込み'],
        ['公式グッズ（タオル・アクスタ）', 'goods', 7500, 0, null],
        ['ランチ・カフェ', 'food', 2800, 0, null],
        ['会場までの電車', 'transport', 860, 0, null],
      ]),
  },
  {
    id: 'onsen',
    icon: '♨️',
    label: 'グループ旅行・温泉（4人・均等割り勘）',
    make: () =>
      build(
        '箱根温泉旅行',
        160000,
        [
          ['あおい', '1'],
          ['けんた', '1'],
          ['さき', '1'],
          ['だいき', '1'],
        ],
        [
          ['旅館 宿泊費（2部屋）', 'hotel', 88000, 0, null, '1泊2食付き'],
          ['レンタカー', 'transport', 15400, 1, null],
          ['ガソリン・高速代', 'transport', 8640, 1, null],
          ['昼食（そば屋）', 'food', 6200, 2, null],
          ['日帰り美術館 入館料', 'ticket', 6400, 3, null],
          ['お土産（会社用）', 'goods', 3240, 2, [0, 2], 'あおい・さき分のみ'],
        ],
        '10r',
      ),
  },
  {
    id: 'camp',
    icon: '🏕️',
    label: 'キャンプ・BBQ（買出し分担＋傾斜割り勘）',
    make: () =>
      build(
        '河原でBBQキャンプ',
        40000,
        [
          ['たけし', '1'],
          ['ゆうこ', '1'],
          ['けん', '1'],
          ['みき', '1'],
          ['こども（はると）', '0.5'],
        ],
        [
          ['キャンプサイト利用料', 'ticket', 6000, 0, null],
          ['スーパー買出し（肉・野菜）', 'food', 12800, 1, null],
          ['お酒・ビール', 'food', 6400, 2, [0, 2], '飲む人だけで割る'],
          ['炭・氷・紙皿', 'other', 2200, 3, null],
          ['ガソリン代', 'transport', 3000, 0, null],
        ],
        '10c',
      ),
  },
  {
    id: 'party',
    icon: '🍻',
    label: 'オフ会・打ち上げ（幹事精算）',
    make: () =>
      build(
        'オフ会 打ち上げ',
        0,
        [
          ['さとう（幹事）', '1'],
          ['すずき', '1'],
          ['たなか', '1.5'],
          ['やまだ', '1'],
          ['ゲスト（講師）', '0'],
        ],
        [
          ['一次会 居酒屋', 'food', 24800, 0, null, '飲み放題コース'],
          ['二次会 カラオケ', 'food', 7600, 0, [0, 1, 2, 3]],
          ['景品・記念品', 'goods', 3300, 1, null],
        ],
        '100c',
      ),
  },
]
