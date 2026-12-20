const FAQ: [string, string][] = [
  [
    '4月始まり以外（1月始まり・10月始まりなど）の年間カレンダーも作れますか？',
    'はい。「1. 基本設定」の「開始月」で1月〜12月のどの月からでも始められ、開始月から12ヶ月分のカレンダーを作ります。1月始まりにすると暦年（1月〜12月）のカレンダーになります。設定した期間は開始月の下に表示されます。',
  ],
  [
    '祝日も営業する会社の場合は、どう設定すればいいですか？',
    '「2. 休日の自動設定」の「祝日の区分」を「出勤」にすると、祝日も出勤日として数えます。ただし、曜日のルールと重なる日は「法定休日 ＞ 法定外休日 ＞ 出勤」の強い方を採用するため、日曜日の祝日は日曜日の区分（例：法定休日）になります。特定の祝日だけ休みにしたい場合は、カレンダーの日付をクリックして個別に切り替えてください。',
  ],
  [
    'ダウンロードしたExcelで出勤日数を修正できますか？',
    'できます。各月の出勤日数の欄を書き換えると、年間就業日数と、2行目の「1ヶ月平均所定労働日数・時間」が数式で自動的に再計算されます。日付のマスの色を変えただけでは日数は変わらないので、休日を変えたときは、その月の出勤日数もあわせて直してください。日付の変更が多い場合は、このツールで設定し直してから再ダウンロードするほうが確実です。',
  ],
  [
    '作った設定は保存されますか？ 別のパソコンで続きを編集できますか？',
    '設定（日付ごとの個別設定を含む）は、お使いのブラウザの中（localStorage）に自動で保存され、サーバーには送信しません。同じ端末・同じブラウザで開けば続きから編集できます。別のパソコンや担当者に引き継ぐときは「設定URLをコピー」でURLを送ると、同じカレンダーを開けます。',
  ],
]

/** SEO用の解説セクション */
export default function Guide() {
  const h3 = 'font-bold text-slate-800'
  const td = 'border border-slate-200 px-3 py-2'
  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 text-[15px] leading-relaxed text-slate-700 shadow-sm sm:p-8 print:hidden">
      <div>
        <h2 className="text-xl font-bold text-slate-800">会社の年間カレンダー作成ツールの使い方</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>「<strong>1. 基本設定</strong>」で対象年度・開始月・タイトル・1日の所定労働時間を入力します。</li>
          <li>
            「<strong>2. 休日の自動設定</strong>」で曜日ごとの区分（出勤／法定休／法定外）と祝日の区分、年末年始・夏季休暇を設定します。創立記念日などは、カレンダーの日付をクリックして個別に切り替えます（「3. 日付ごとの個別設定」）。
          </li>
          <li>
            年間就業日数・1ヶ月平均所定労働日数・時間を確認し、「<strong>Excel (.xlsx) をダウンロード</strong>」か「<strong>印刷する（PDF保存）</strong>」で出力します。
          </li>
        </ol>
      </div>

      <h2 className="text-xl font-bold text-slate-800">年間勤務カレンダーの作り方と基礎知識</h2>

      <div>
        <h3 className={h3}>法定休日と法定外休日の違い</h3>
        <p>
          労働基準法では、使用者は労働者に<strong>毎週少なくとも1回</strong>（または4週間を通じて4日以上）の休日を与えなければならないと定めています（第35条）。
          この法律で義務づけられた休日が<strong>「法定休日」</strong>で、それ以外に会社が独自に定める休日（週休2日制の土曜日、祝日、年末年始など）が<strong>「法定外休日」</strong>です。
        </p>
        <div className="my-3 overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className={td}>区分</th>
                <th className={td}>内容</th>
                <th className={td}>休日に働いた場合の割増賃金</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className={`${td} whitespace-nowrap`} style={{ background: '#F4CCCC' }}>法定休日</td>
                <td className={td}>法律で定められた週1日（または4週4日）の休日。例：日曜日</td>
                <td className={td}>休日労働として35%以上</td>
              </tr>
              <tr>
                <td className={`${td} whitespace-nowrap`} style={{ background: '#C9DAF8' }}>法定外休日</td>
                <td className={td}>会社が任意に定める休日。例：土曜日・祝日・年末年始</td>
                <td className={td}>週40時間を超えた分は時間外労働として25%以上</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          割増率が異なるため、どの日が法定休日かを就業規則や勤務カレンダーで明確にしておくことが、正しい給与計算につながります。
        </p>
      </div>

      <div>
        <h3 className={h3}>1ヶ月平均所定労働日数・労働時間の計算方法</h3>
        <p>月によって日数や休日の数が違うため、月給制の残業単価などは「1ヶ月平均所定労働時間」をもとに計算するのが一般的です。</p>
        <ul className="my-2 list-disc space-y-1 pl-5">
          <li>
            <strong>年間就業日数</strong> ＝ 365日（うるう年は366日）－ 年間休日数
          </li>
          <li>
            <strong>1ヶ月平均所定労働日数</strong> ＝ 年間就業日数 ÷ 12
          </li>
          <li>
            <strong>1ヶ月平均所定労働時間</strong> ＝ 1ヶ月平均所定労働日数 × 1日の所定労働時間
          </li>
        </ul>
        <p>
          例：年間就業日数が240日、1日の所定労働時間が8時間なら、1ヶ月平均所定労働日数は 240 ÷ 12 ＝ 20.00日、1ヶ月平均所定労働時間は 20 × 8 ＝ 160.00時間です。
          残業1時間あたりの単価は「月給（基本給＋諸手当）÷ 1ヶ月平均所定労働時間 × 1.25」で求めます。
          このツールでは小数第2位まで（四捨五入）で表示しています。
        </p>
      </div>

      <div>
        <h3 className={h3}>年度カレンダーの作り方</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>対象年度と開始月を選びます（4月始まりの会計年度のほか、1月始まりにも対応）。</li>
          <li>曜日ごとに「出勤／法定休日／法定外休日」を設定します。一般的な週休2日制なら、日曜を法定休日、土曜を法定外休日にします。</li>
          <li>祝日の扱いと、年末年始・夏季休暇を一括で設定します。</li>
          <li>創立記念日や計画年休、休館日などは、プレビューの日付をクリックして個別に切り替えます。</li>
          <li>年間就業日数と平均所定労働時間を確認し、Excelでダウンロード、またはそのまま印刷します。</li>
        </ol>
        <p className="mt-2">
          作成した勤務カレンダーは、就業規則の別紙として社内に掲示・配布したり、1年単位の変形労働時間制の労使協定に添付する年間カレンダーのたたき台として活用できます。
        </p>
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
          このツールは勤務カレンダー作成を補助するもので、労働基準法上の要件（法定休日の確保、変形労働時間制の上限日数など）を自動で判定するものではありません。
          実際の運用にあたっては、就業規則や労使協定、社会保険労務士などの専門家にご確認ください。
        </p>
      </div>
    </section>
  )
}
