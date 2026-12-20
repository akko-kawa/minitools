/** SEO用の解説セクション */
export default function Guide() {
  const h3 = 'font-bold text-slate-800'
  const th = 'border border-slate-200 px-2 py-1.5 text-left'
  const td = 'border border-slate-200 px-2 py-1.5'
  const link = 'text-teal-700 underline'
  const rows: [string, string, string][] = [
    ['未就学児', '1〜1,000円', '1,000円'],
    ['小学校低学年', '2,001〜3,000円', '3,000円'],
    ['小学校高学年', '4,001〜5,000円', '5,000円'],
    ['中学生', '4,001〜5,000円', '5,000円'],
    ['高校生', '9,001〜1万円', '1万円'],
    ['大学生・専門学校生など', '9,001〜1万円', '1万円'],
  ]
  const faq: [string, string][] = [
    ['お年玉は新札でないと失礼ですか？', '決まりではありませんが、「新しい年を新しいお札で」という気持ちを込めて新札を使う家庭が多いです。間に合わないときは、手元のお札から折り目や汚れの少ないものを選べば十分です。'],
    ['ATMで新札を引き出せますか？', 'ATMでは新札を指定できません。新札がほしいときは、銀行の窓口や両替機を利用します。両替機は、その銀行のキャッシュカードが必要な場合や、1日の枚数に上限がある場合があります。'],
    ['5,000円は、5千円札1枚と千円札5枚のどちらで渡せばいいですか？', 'どちらでもかまいません。小さい子やすぐ使いたい子には千円札が便利で、ポチ袋に入れやすいのは5千円札1枚です。「包み方」を「千円札だけ」にすると、千円札で渡す場合の枚数に切り替わります。'],
    ['きょうだいや、いとこ同士で金額が同じときは？', '「人数」を増やすと1行にまとめられます。名前を分けて印刷したいときは、「複製」で行を分けてください。'],
    ['入力した内容は保存されますか？', '学年・金額・人数・包み方は、お使いのブラウザの中だけに保存され、次に開いたときも残ります。名前・メモは保存しないので、残したい場合は印刷するか、両替メモをコピーしてください。サーバーには何も送信しません。'],
  ]
  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 text-[15px] leading-relaxed text-slate-700 shadow-sm sm:p-8 print:hidden">
      <h2 className="text-xl font-bold text-slate-800">お年玉計算機の使い方と、新札の準備のコツ</h2>

      <div>
        <h3 className={h3}>使い方（3ステップ）</h3>
        <ol className="mt-1 list-decimal space-y-1 pl-5">
          <li>
            <strong>渡す相手を追加</strong>します。学年のボタンを押すと、目安の金額が入った行が増えます。同じ金額の相手は「人数」でまとめられます。
          </li>
          <li>
            <strong>金額と包み方を調整</strong>します。わが家のルールがあるときは「学年ごとの金額をまとめて変える」が便利です。
          </li>
          <li>
            <strong>必要な新札の枚数を確認</strong>し、「両替メモをコピー」または印刷して銀行へ持っていきます。印刷すると、ポチ袋ごとの中身のチェック表も付きます。
          </li>
        </ol>
      </div>

      <div>
        <h3 className={h3}>お年玉の相場（学年別の目安）</h3>
        <p>
          初期の金額は、全国の15〜79歳5,000人に聞いた調査で、学年ごとに最も多かった金額帯をもとにしています。平均額ではないので、親戚どうしの取り決めや家計に合わせて変えてください。
        </p>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50">
                <th className={th}>渡す相手</th>
                <th className={th}>最も多い金額帯</th>
                <th className={th}>初期の金額</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([a, b, c]) => (
                <tr key={a}>
                  <td className={`${td} font-medium`}>{a}</td>
                  <td className={td}>{b}</td>
                  <td className={td}>{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-slate-500">
          出典：
          <a href="https://www.intage.co.jp/news/7129/" target="_blank" rel="noopener noreferrer" className={link}>
            インテージ「2026年お年玉調査」
          </a>
          （2025年11月調査）。2026年12月時点で確認。「初期の金額」は当サイトが金額帯の上限をもとに設定したものです。
        </p>
      </div>

      <div>
        <h3 className={h3}>必要な新札の枚数の数え方</h3>
        <p>
          総額がわかっても、お札の枚数はわかりません。たとえば3,000円を2人、5,000円を1人に渡すと総額は11,000円ですが、1万円札1枚と千円札1枚では分けられず、<strong>5千円札1枚と千円札6枚</strong>が必要です。
          このツールは1人分ずつお札に分けてから枚数を足すので、渡すときに「千円札が足りない」となるのを防げます。
        </p>
      </div>

      <div>
        <h3 className={h3}>新札はどこで、いつまでに用意する？</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>
            <strong>銀行の窓口・両替機</strong>で両替するのが基本です。手数料や無料になる枚数は、銀行・口座の有無・枚数によって違います。行く前に、利用する銀行の公式サイトで確認してください。
          </li>
          <li>
            <strong>銀行の窓口は、12月31日から1月3日まで休み</strong>です。2026年の年末は12月30日（水）が最後の営業日ですが、混雑したり新札がなくなったりすることもあるため、早めに行くと安心です。
          </li>
          <li>
            日本銀行では、
            <a href="https://www.boj.or.jp/about/services/bn/hikikae2.htm" target="_blank" rel="noopener noreferrer" className={link}>
              両替や新札への単純な交換は行っていません
            </a>
            。
          </li>
        </ul>
      </div>

      <div>
        <h3 className={h3}>ポチ袋への入れ方</h3>
        <p>
          お札を折るときは、肖像のある面を上にして置き、左側、右側の順に内側へ折る三つ折りが一般的です。複数枚のときは、向きをそろえて重ねてから一緒に折ります。硬貨は表を上にして入れると、取り出したときにきれいに見えます。
        </p>
      </div>

      <div>
        <h3 className={h3}>よくある質問（FAQ）</h3>
        <dl className="mt-2 space-y-3">
          {faq.map(([q, a]) => (
            <div key={q} className="rounded-xl bg-slate-50 p-3">
              <dt className="font-bold text-slate-800">Q. {q}</dt>
              <dd className="mt-1 text-sm">A. {a}</dd>
            </div>
          ))}
        </dl>
      </div>

      <p className="border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
        ※金額の目安は調査結果にもとづく参考情報です。両替の手数料・営業日・営業時間は変わることがあるため、各金融機関の最新の案内をご確認ください。
      </p>
    </section>
  )
}
