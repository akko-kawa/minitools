import { newRow, type Kind, type Timetable } from './model'

type Item = [min: number, title: string, kind?: Kind, owner?: string, note?: string]

const build = (title: string, start: string, targetEnd: string, items: Item[]): Omit<Timetable, 'date' | 'venue'> => ({
  title,
  start,
  targetEnd,
  rows: items.map(([min, t, kind = 'main', owner = '', note = '']) => newRow({ min: String(min), title: t, kind, owner, note })),
})

export const TEMPLATES: { id: string; label: string; make: () => Omit<Timetable, 'date' | 'venue'> }[] = [
  {
    id: 'meeting',
    label: '定例会議（60分）',
    make: () =>
      build('定例会議 進行表', '10:00', '11:00', [
        [5, '開会・本日の議題確認', 'main', '司会', '議題一覧を画面共有'],
        [5, '前回議事録・ToDoの確認', 'main', '書記'],
        [20, '各部署からの報告', 'main', '各部署', '1部署あたり5分目安'],
        [15, '議題1：〇〇の検討', 'main', '担当部署'],
        [10, '議題2：〇〇の決定', 'main', '担当部署'],
        [5, '連絡事項・次回日程の確認・閉会', 'main', '司会'],
      ]),
  },
  {
    id: 'workshop',
    label: 'ワークショップ・研修（3時間）',
    make: () =>
      build('〇〇ワークショップ 進行表', '13:00', '16:00', [
        [10, '開会・オリエンテーション', 'main', '山田（司会）', 'マイク2本・スライド投影'],
        [15, 'アイスブレイク（自己紹介）', 'main', '山田', 'BGM・タイマー'],
        [30, '講義①：基礎知識', 'main', '佐藤（講師）', '配布資料A'],
        [10, '休憩・換気', 'break', '', '窓を開ける'],
        [40, 'グループワーク①', 'main', '佐藤', '模造紙・付箋・ペン'],
        [10, '休憩・換気', 'break'],
        [30, 'グループワーク②（まとめ）', 'main', '佐藤'],
        [25, '各グループ発表・共有', 'main', '山田（司会）', '1グループ5分'],
        [7, 'まとめ・質疑応答', 'main', '佐藤'],
        [3, '閉会・アンケート案内', 'main', '山田（司会）', 'アンケートQRコード'],
      ]),
  },
  {
    id: 'seminar',
    label: '講演会・セミナー（2時間）',
    make: () =>
      build('〇〇講演会 進行表', '13:30', '15:30', [
        [30, '開場・受付', 'prep', '受付係', '名簿・名札・資料セット'],
        [5, '開会挨拶', 'main', '主催者代表', '照明：客席暗転'],
        [35, '講演①', 'main', '講師A', 'ピンマイク・PC接続確認'],
        [10, '休憩・換気', 'break', '', '次の講師のPC切り替え'],
        [25, '講演②', 'main', '講師B'],
        [10, '質疑応答', 'main', '司会', 'ハンドマイク回し'],
        [5, '閉会・アンケート案内', 'main', '司会', '照明：明転'],
      ]),
  },
]
