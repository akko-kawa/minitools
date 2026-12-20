import { todayISO, ymd } from '../../lib/isoDate'
import { ERAS, eraRangeText, formatWarekiYM } from '../../lib/wareki'
import { schoolTimeline, type StageId } from './school'

/** 早見表に載せる生まれ年（平成15〜25年＝2003〜2013年） */
const TABLE_YEARS = Array.from({ length: 11 }, (_, i) => 2003 + i)

/** 早見表の列（すべて school.ts の schoolTimeline で計算する） */
const TABLE_COLS: { id: StageId; kind: 'entry' | 'grad'; label: string; month: number }[] = [
  { id: 'elem', kind: 'entry', label: '小学校入学', month: 4 },
  { id: 'jhs', kind: 'entry', label: '中学校入学', month: 4 },
  { id: 'hs', kind: 'entry', label: '高校入学', month: 4 },
  { id: 'hs', kind: 'grad', label: '高校卒業', month: 3 },
  { id: 'univ', kind: 'grad', label: '大学卒業', month: 3 },
]

/** 卒業する人の生年月日の範囲を求める学校 */
const GRAD_STAGES: { id: StageId; label: string }[] = [
  { id: 'elem', label: '小学校' },
  { id: 'jhs', label: '中学校' },
  { id: 'hs', label: '高校' },
  { id: 'jc', label: '短大・専門学校（2年制）' },
  { id: 'univ', label: '大学（4年制）' },
]

const timelineOf = (birth: string) => new Map(schoolTimeline(birth, {}, 0).map((r) => [r.stage.id, r]))

/** 学年の最初の生まれ（4月2日）が y 年の人の、各学校の入学・卒業年 */
const gradeOf = (y: number) => timelineOf(`${y}-04-02`)

/** 西暦年の和暦表記（例：2008 → 平成20年） */
const eraYear = (y: number) => formatWarekiYM(y, 6).replace(/6月$/, '')

/** 「今年度」に卒業する人の生年月日の範囲（浪人・留年なし） */
function graduatesOf(gradYear: number) {
  return GRAD_STAGES.map(({ id, label }) => {
    // 4月2日生まれの学年で卒業年が gradYear になる年を探す（school.ts の計算に合わせる）
    const y = gradYear - (gradeOf(gradYear).get(id)!.gradYear - gradYear)
    return { label, from: y, to: y + 1 }
  })
}

function SchoolYearTable() {
  const th = 'border border-slate-200 px-2 py-1.5 text-left'
  const td = 'border border-slate-200 px-2 py-1.5 whitespace-nowrap'
  return (
    <div className="my-2 overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <caption className="mb-1 text-left text-xs text-slate-500">浪人・留年・休学なしの場合。入学は4月、卒業は3月です。</caption>
        <thead>
          <tr className="bg-slate-100">
            <th className={th}>生まれ年</th>
            <th className={th}>誕生日</th>
            {TABLE_COLS.map((c) => (
              <th key={c.label} className={th}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {TABLE_YEARS.flatMap((y) =>
            (['normal', 'early'] as const).map((kind) => {
              // 早生まれ（1/1〜4/1）は前年4月2日以降に生まれた人と同じ学年
              const tl = timelineOf(kind === 'early' ? `${y}-01-01` : `${y}-04-02`)
              return (
                <tr key={`${y}-${kind}`} className={kind === 'early' ? 'bg-slate-50' : undefined}>
                  {kind === 'normal' && (
                    <td rowSpan={2} className={`${td} font-medium`}>
                      {y}年
                      <span className="block text-xs font-normal text-slate-500">{eraYear(y)}</span>
                    </td>
                  )}
                  <td className={td}>{kind === 'early' ? '1/1〜4/1（早生まれ）' : '4/2〜12/31'}</td>
                  {TABLE_COLS.map((c) => {
                    const r = tl.get(c.id)!
                    return (
                      <td key={c.label} className={td}>
                        {c.kind === 'entry' ? r.entryYear : r.gradYear}年{c.month}月
                      </td>
                    )
                  })}
                </tr>
              )
            }),
          )}
        </tbody>
      </table>
    </div>
  )
}

/** 個人情報の取り扱いとSEO用の解説セクション */
export default function Guide() {
  const h3 = 'font-bold text-slate-800'
  const td = 'border border-slate-200 px-3 py-2'
  // 学校の年度（4月〜翌3月）。今年度の卒業は翌年3月
  const [ty, tm] = ymd(todayISO())
  const fy = tm >= 4 ? ty : ty - 1
  const fyLabel = `${fy}年度（${formatWarekiYM(fy, 4).replace(/4月$/, '度')}）`
  const gradYM = `${fy + 1}年3月（${formatWarekiYM(fy + 1, 3)}）`
  const graduates = graduatesOf(fy + 1)
  const faq: [string, string][] = [
    ['入力した生年月日はどこかに送信・保存されますか？', 'いいえ。計算はすべてお使いのブラウザの中で行い、生年月日や名簿がサーバーに送信・保存されることはありません。URLにも含まれず、ページを閉じると入力内容は消えます。'],
    ['2月29日生まれの人は、いつ年をとりますか？', '「年齢計算ニ関スル法律」により、誕生日の前日が終わる時点で1歳加算されます。うるう年でない年は2月28日の終わり（＝3月1日の始まり）に年をとる扱いで、このツールもその考え方で計算しています。'],
    ['1989年（昭和64年・平成元年）や2019年（平成31年・令和元年）の扱いは？', '改元日で正確に判定します。1989年1月7日までは昭和64年、1月8日からは平成元年、2019年4月30日までは平成31年、5月1日からは令和元年です。早見表では改元のあった年に2つの元号を併記しています。'],
    ['Excelから貼り付けた日付が数字（例：31187）になりました', 'Excelの日付は内部では「シリアル値」という数字で管理されています。5桁の数字はシリアル値として自動で日付に変換します。'],
  ]
  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 text-[15px] leading-relaxed text-slate-700 shadow-sm sm:p-8">
      <div>
        <h2 className="text-xl font-bold text-slate-800">年齢・卒業年度 早見表の使い方</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>「<strong>個人計算</strong>」タブで生年月日を入力します。「西暦で入力」「和暦で入力」を切り替えられます。</li>
          <li>
            満年齢・数え年・干支と、小学校から大学院までの入学・卒業年月を確認します。浪人・留年・休学がある場合は「高校卒業後の浪人」や各学校の「留年・休学」で年数を足します。
          </li>
          <li>
            履歴書に使うときは「<strong>学歴をテキストコピー</strong>」を押します。年齢から生まれ年を調べるなら「<strong>早見表</strong>」タブ、名簿をまとめて変換するなら「<strong>名簿の一括変換</strong>」タブを使います。
          </li>
        </ol>
      </div>

      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
        <h2 className="font-bold text-emerald-900">🔒 生年月日・名簿データの取り扱いについて</h2>
        <p className="mt-1 text-sm text-emerald-900">
          生年月日は個人を特定しうる大切な情報です。このツールは、和暦変換・年齢計算からExcelファイルの作成まで、すべてをお使いの端末のブラウザ内で行います。
          入力内容が当サイトや第三者のサーバーに送信・保存されることはないため、社員名簿や会員名簿の年齢確認にも安心してお使いいただけます。
        </p>
      </div>

      <h2 className="text-xl font-bold text-slate-800">和暦・年齢・卒業年度の基礎知識</h2>

      <div>
        <h3 className={h3}>元号と改元日の一覧</h3>
        <div className="my-2 overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className={td}>元号</th>
                <th className={td}>期間</th>
                <th className={td}>略号</th>
              </tr>
            </thead>
            <tbody>
              {[...ERAS].reverse().map((e) => (
                <tr key={e.name}>
                  <td className={`${td} font-medium`}>{e.name}</td>
                  <td className={td}>{eraRangeText(ERAS.indexOf(e))}</td>
                  <td className={td}>{e.abbr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm">
          元号が変わった年は、改元日の前後で元号が異なります。書類の生年月日を和暦で書くときは、年だけでなく月日まで確認しましょう（例：1989年1月7日生まれは「昭和64年」、1月8日生まれは「平成元年」）。
          明治は1868年10月23日に改元されましたが、その年の1月1日に遡って明治元年とされたため、このツールでは1868年1月1日から明治として扱います。
        </p>
      </div>

      <div>
        <h3 className={h3}>満年齢と数え年の違い</h3>
        <p>
          <strong>満年齢</strong>は、生まれた日を0歳として誕生日が来るたびに1歳ずつ加える数え方で、現在の法律や書類で使われる一般的な年齢です。
          <strong>数え年</strong>は、生まれた年を1歳とし、元日（1月1日）を迎えるたびに1歳加える昔ながらの数え方で、七五三や厄年、長寿のお祝いなどで使われることがあります。
          数え年は、誕生日前なら満年齢＋2歳、誕生日後なら満年齢＋1歳になります。
        </p>
      </div>

      <div>
        <h3 className={h3}>早生まれと入学・卒業年度の計算方法</h3>
        <p>
          日本の学校では、4月2日から翌年4月1日までに生まれた子どもが同じ学年になります。そのため<strong>1月1日〜4月1日生まれ（早生まれ）</strong>は、前の年の4月2日以降に生まれた人と同じ学年です。
          4月1日生まれが早生まれになるのは、法律上「誕生日の前日の終わり」に年をとるため、3月31日の終わりに6歳になり、4月1日の入学に間に合うからです。
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>小学校入学：満6歳になった後の最初の4月（早生まれは生まれ年＋6年、それ以外は＋7年）</li>
          <li>中学校入学：小学校卒業の年の4月（入学から6年後）、高校入学：中学校卒業の年の4月（さらに3年後）</li>
          <li>大学卒業：高校卒業から4年後の3月（浪人・留年・休学があればその年数を加算）</li>
        </ul>
        <p className="mt-2 text-sm">履歴書の学歴欄では、卒業年月を間違えやすいので、このツールで計算した年月を下書きに使うと便利です。</p>
      </div>

      <div>
        <h3 className={h3}>今年卒業する人は何年度？ 卒業する人の生年月日</h3>
        <p>
          学校の「年度」は4月1日に始まり、翌年3月31日に終わります。卒業式は3月なので、「◯年3月卒業」は<strong>その前の年の4月に始まった年度</strong>の卒業です。
          例えば2027年3月の卒業は2026年度（令和8年度）、2026年3月の卒業は2025年度（令和7年度）の卒業になります。
        </p>
        <p className="mt-2">
          いまは<strong>{fyLabel}</strong>です。この年度の卒業（{gradYM}）にあたる人の生年月日は次のとおりです（浪人・留年なしの場合）。
        </p>
        <div className="my-2 overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className={td}>{gradYM}に卒業する学校</th>
                <th className={td}>生年月日</th>
              </tr>
            </thead>
            <tbody>
              {graduates.map((g) => (
                <tr key={g.label}>
                  <td className={`${td} font-medium`}>{g.label}</td>
                  <td className={td}>
                    {g.from}年4月2日〜{g.to}年4月1日生まれ
                    <span className="block text-xs text-slate-500">
                      {eraYear(g.from)}4月2日〜{eraYear(g.to)}4月1日
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm">
          生まれ年が同じでも、1月1日〜4月1日生まれ（早生まれ）は1つ上の学年になるため、卒業も1年早くなります。浪人・留年・休学があった人は、上の「個人計算」タブで年数を足して確認してください。
        </p>
      </div>

      <div>
        <h3 className={h3}>平成15年〜平成25年生まれの入学・卒業年 早見表（早生まれ対応）</h3>
        <p>
          同じ年に生まれた人でも、<strong>4月2日〜12月31日生まれ</strong>と<strong>1月1日〜4月1日生まれ（早生まれ）</strong>では学年が1つ違い、入学・卒業の年も1年ずれます。
          早生まれの人は、前の年の4月2日以降に生まれた人と同じ年に入学・卒業します。
        </p>
        <SchoolYearTable />
        <p className="text-sm">
          短大・専門学校（2年制）は高校卒業の2年後、大学院（修士課程2年）は大学卒業の2年後の3月が修了の目安です。表にない生まれ年は、上のツールの「個人計算」タブで確認できます。
        </p>
      </div>

      <div>
        <h3 className={h3}>干支（えと）とは</h3>
        <p>
          干支は「十干（甲・乙・丙…）」と「十二支（子・丑・寅…）」を組み合わせた60通りの暦で、年賀状などでよく使われるのは十二支の動物です。
          本来は立春や旧正月で切り替わる考え方もありますが、一般的には1月1日で切り替える扱いが広く使われており、このツールもその方式で表示しています。
        </p>
      </div>

      <div>
        <h3 className={h3}>よくある質問</h3>
        <dl className="mt-2 space-y-3">
          {faq.map(([q, a]) => (
            <div key={q} className="rounded-xl bg-slate-50 p-3">
              <dt className="font-bold text-slate-800">Q. {q}</dt>
              <dd className="mt-1 text-sm">A. {a}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
