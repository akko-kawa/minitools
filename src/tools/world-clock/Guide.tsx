/** SEO用の解説セクション */
export default function Guide() {
  const h3 = 'font-bold text-slate-800'
  const rows: [string, string, string][] = [
    ['ニューヨーク', '−14時間', '−13時間（3月中旬〜11月上旬）'],
    ['ロンドン', '−9時間', '−8時間（3月下旬〜10月下旬）'],
    ['パリ・ベルリン', '−8時間', '−7時間（3月下旬〜10月下旬）'],
    ['ロサンゼルス', '−17時間', '−16時間（3月中旬〜11月上旬）'],
    ['ホノルル', '−19時間', 'サマータイムなし'],
    ['シンガポール', '−1時間', 'サマータイムなし'],
    ['シドニー', '+1時間（4月上旬〜10月上旬）', '+2時間（10月上旬〜4月上旬）'],
  ]
  const faq: [string, string][] = [
    ['サマータイム（夏時間）には対応していますか？', 'はい。ブラウザ標準の国際化機能（Intl.DateTimeFormat）とIANAタイムゾーンデータベースを使って計算しているため、各国のサマータイムの開始・終了日が自動で反映されます。日時を指定した変換でも、その日付時点のルールで計算します。'],
    ['サマータイムの切り替え時刻を指定するとどうなりますか？', '夏時間が始まる日の深夜（例：アメリカの3月の午前2時台）は時計が1時間進むため、その時刻は存在しません。その場合は注意書きを表示し、切り替え後の時刻として計算します。'],
    ['表示される時刻はどれくらい正確ですか？', 'お使いの端末（パソコン・スマホ）の時計をもとに表示しています。端末の時計がずれていると、表示もずれます。タイムゾーンのルールはブラウザに内蔵されたデータを使うため、急な制度変更の直後はブラウザの更新が必要な場合があります。'],
    ['追加した都市は保存されますか？', 'はい。お使いのブラウザの中（localStorage）に保存され、次回アクセス時も同じ都市が表示されます。サーバーには送信しません。指定した日時と基準都市はページのURLに入るので、URLを送れば相手にも同じ変換結果を見せられます。'],
    ['一覧にない都市を追加できますか？', '検索欄に英語の都市名（例：Dublin、Kolkata）を入力すると、ブラウザが対応しているすべてのタイムゾーンから探せます。'],
  ]
  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 text-[15px] leading-relaxed text-slate-700 shadow-sm sm:p-8">
      <h2 className="text-xl font-bold text-slate-800">世界時計・時差計算ツールの使い方</h2>

      <div>
        <h3 className={h3}>現在の時刻を確認する</h3>
        <p>
          ページを開くと、日本（東京）と登録した都市の現在時刻が1秒ごとに更新されます。各都市のカードには、日付・曜日・日本との時差・サマータイム中かどうかを表示し、
          現地が昼（6:00〜18:00）なら☀️、夜なら🌙のアイコンと濃い色のカードで表示します。「相手が寝ている時間に連絡してしまう」のを防ぐ目安にしてください。
        </p>
      </div>

      <div>
        <h3 className={h3}>日時を指定して変換する（会議・電話の時間調整に）</h3>
        <ol className="mt-1 list-decimal space-y-1 pl-5">
          <li><strong>基準の都市</strong>を選びます（初期値は日本）。「ニューヨークの朝9時は日本の何時？」なら、ニューヨークを選びます。</li>
          <li><strong>日付と時刻</strong>を入力すると、一覧のすべての都市の日時が連動して切り替わります。±30分・±1時間ボタンで少しずつずらすこともできます。</li>
          <li><strong>「結果をコピー」</strong>を押すと「日本 2026/12/15(火) 10:00 ＝ ニューヨーク 2026/12/14(月) 20:00」の形式でコピーされ、LINEやメールにそのまま貼り付けられます。</li>
          <li>「現在時刻に戻す」でリアルタイム表示に戻ります。</li>
        </ol>
      </div>

      <div>
        <h3 className={h3}>時差の計算方法と、日付がずれるときの注意</h3>
        <p>
          時差は「現地時刻 − 日本時刻」で表します。日本はUTC+9（協定世界時より9時間進んでいる）なので、例えばUTC−5のニューヨークとの時差は−14時間です。
          日本の朝10時はニューヨークでは<strong>前日</strong>の夜20時になるように、時差が大きい都市では日付も変わります。
          このツールでは日本と日付が違う場合に「日本の前日」「日本の翌日」と表示するので、締切日や会議日の取り違えを防げます。
        </p>
      </div>

      <div>
        <h3 className={h3}>主な都市と日本の時差（早見表）</h3>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50">
                <th className="border border-slate-200 px-2 py-1.5 text-left">都市</th>
                <th className="border border-slate-200 px-2 py-1.5 text-left">通常（標準時）</th>
                <th className="border border-slate-200 px-2 py-1.5 text-left">サマータイム期間</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([c, a, b]) => (
                <tr key={c}>
                  <td className="border border-slate-200 px-2 py-1.5 font-medium">{c}</td>
                  <td className="border border-slate-200 px-2 py-1.5">{a}</td>
                  <td className="border border-slate-200 px-2 py-1.5">{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-slate-500">
          ※サマータイムの期間は国・年によって異なります。正確な時刻は上のツールでその日付を指定して確認してください。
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

      <p className="text-sm text-slate-500">
        ※表示される時刻はお使いの端末の時計とブラウザ内蔵のタイムゾーン情報にもとづく目安です。航空便・契約・法的な期限など重要な用途では、公式の情報もあわせてご確認ください。
      </p>
    </section>
  )
}
