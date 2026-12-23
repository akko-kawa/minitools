const FAQ: [string, string][] = [
  [
    '第2・第4月曜だけ休館、という設定はできますか？',
    'できます。「3. 休館日・休日のルール」の月曜の行で「第2」と「第4」を押してください。「第2月曜」は、その月で2回目に来る月曜のことです。カレンダーの2段目とは限らないので、できあがったカレンダーで日付を確認してください。',
  ],
  [
    '休館日の「休館」という文字を、別の言葉に変えられますか？',
    '変えられます。「4. 休みの日の表示」で、休館日・休日・その他の休みのそれぞれに、文字と背景色、文字色を設定できます。「定休日」「お休み」「CLOSED」など10文字まで入ります。空欄にすると、文字を入れずに色だけで表します。',
  ],
  [
    'ダウンロードしたExcelに、予約や行事を書き込めますか？',
    '書き込めます。開館日のマスは空欄になっているので、そのまま入力してください。長い文字はマスの中で折り返します。ただし、Excelの上で休館日を増やしても色や文字は自動では変わりません。休みの変更が多いときは、このツールで直してからもう一度ダウンロードするほうが確実です。',
  ],
  [
    '印刷すると2枚に分かれたり、縦向きになったりします。',
    'ExcelにはA4・横・1ページに収める設定が入っています。印刷画面で用紙サイズや向き、「拡大縮小なし」などに変わっていないか確認してください。ブラウザから直接印刷する場合は、用紙をA4・横にし、休みの日の色が出ないときは「背景のグラフィック」をオンにします。',
  ],
  [
    '1年分をまとめて作れますか？',
    '「作る月数」で12か月を選ぶと、1つのExcelファイルに月ごとのシートが12枚できます。まとめて印刷するときは、Excelの印刷画面で「ブック全体を印刷」を選んでください。',
  ],
]

/** SEO用の解説セクション */
export default function Guide() {
  const h3 = 'font-bold text-slate-800'
  const td = 'border border-slate-200 px-3 py-2 align-top'
  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 text-[15px] leading-relaxed text-slate-700 shadow-sm sm:p-8 print:hidden">
      <div>
        <h2 className="text-xl font-bold text-slate-800">休館日カレンダーの作り方</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>「1. 年月と見出し」で年月とタイトルを決め、必要なら館や部屋の名前を入れます。「2. 1日の区分」は、午前・午後・夜間のほか、時間帯や部屋名にも変えられます。</li>
          <li>「3. 休館日・休日のルール」で定休日と祝日の扱いを選び、「4. 休みの日の表示」で文字と色を決めます。</li>
          <li>臨時休館などは、種類を選んでカレンダーの日付を押します。「Excel (.xlsx) をダウンロード」で保存し、A4横で印刷します。</li>
        </ol>
      </div>

      <div>
        <h3 className={h3}>月曜休館で、月曜が祝日だったときの休館日</h3>
        <p>
          公民館や図書館、美術館などでは「月曜休館。ただし月曜が祝日の場合は開館し、次の平日に休館」という決まりがよく見られます。
          「開館して、次の平日を休みにする」を選ぶと、振り替えた日まで自動で計算します。毎週月曜を定休日にした場合の例は、次のとおりです。
        </p>
        <div className="my-3 overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className={td}>祝日と重なる月曜</th>
                <th className={td}>振り替えた休館日</th>
                <th className={td}>理由</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className={td}>2027年1月11日（成人の日）</td>
                <td className={td}>1月12日（火）</td>
                <td className={td}>翌日が平日</td>
              </tr>
              <tr>
                <td className={td}>2027年3月22日（振替休日）</td>
                <td className={td}>3月23日（火）</td>
                <td className={td}>21日の春分の日が日曜のため、22日が振替休日になる</td>
              </tr>
              <tr>
                <td className={td}>2027年5月3日（憲法記念日）</td>
                <td className={td}>5月6日（木）</td>
                <td className={td}>4日・5日も祝日なので、その次の平日まで送る</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>土曜・日曜と、ほかの定休日、年末年始の休みは飛ばして数えます。施設の決まりが違うときは、日付を押して直してください。</p>
      </div>

      <div>
        <h3 className={h3}>「休館日」「休日」「その他の休み」の使い分け</h3>
        <p>
          休みは3種類まで分けて表示できます。たとえば、定休日は灰色の「休館」、祝日は赤の「休み」、設備の点検日は黄色の「点検日」とすると、なぜ休みなのかが一目で伝わります。
          白黒で印刷するなら、色だけに頼らず文字も入れておくと見分けやすくなります。
        </p>
      </div>

      <div>
        <h3 className={h3}>こんな使い方ができます</h3>
        <ul className="list-disc space-y-1 pl-5">
          <li>公民館・集会所・貸し会議室の、部屋ごとの利用予定表</li>
          <li>窓口や館内に貼る、休館日のお知らせカレンダー</li>
          <li>教室・サロン・診療所などの、午前・午後に分かれた月間予定表</li>
        </ul>
      </div>

      <div>
        <h3 className={h3}>よくある質問（FAQ）</h3>
        <dl className="mt-2 space-y-3">
          {FAQ.map(([q, a]) => (
            <div key={q} className="rounded-xl bg-slate-50 p-3">
              <dt className="font-bold text-slate-800">Q. {q}</dt>
              <dd className="mt-1 text-sm">A. {a}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
        <p className="font-bold">ご注意</p>
        <p>
          将来の祝日は、法律の改正や春分の日・秋分の日の正式な決定によって変わることがあります。掲示や配布の前に、休館日と祝日をご確認ください。
        </p>
      </div>
    </section>
  )
}
