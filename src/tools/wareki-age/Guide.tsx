import { ERAS, eraRangeText } from '../../lib/wareki'

/** 個人情報の取り扱いとSEO用の解説セクション */
export default function Guide() {
  const h3 = 'font-bold text-slate-800'
  const td = 'border border-slate-200 px-3 py-2'
  const faq: [string, string][] = [
    ['入力した生年月日はどこかに送信・保存されますか？', 'いいえ。計算はすべてお使いのブラウザの中で行い、生年月日や名簿がサーバーに送信・保存されることはありません。URLにも含まれず、ページを閉じると入力内容は消えます。'],
    ['2月29日生まれの人は、いつ年をとりますか？', '「年齢計算ニ関スル法律」により、誕生日の前日が終わる時点で1歳加算されます。うるう年でない年は2月28日の終わり（＝3月1日の始まり）に年をとる扱いで、このツールもその考え方で計算しています。'],
    ['1989年（昭和64年・平成元年）や2019年（平成31年・令和元年）の扱いは？', '改元日で正確に判定します。1989年1月7日までは昭和64年、1月8日からは平成元年、2019年4月30日までは平成31年、5月1日からは令和元年です。早見表では改元のあった年に2つの元号を併記しています。'],
    ['Excelから貼り付けた日付が数字（例：31187）になりました', 'Excelの日付は内部では「シリアル値」という数字で管理されています。5桁の数字はシリアル値として自動で日付に変換します。'],
  ]
  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 text-[15px] leading-relaxed text-slate-700 shadow-sm sm:p-8">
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
