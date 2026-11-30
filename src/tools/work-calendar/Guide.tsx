/** SEO用の解説セクション */
export default function Guide() {
  const h3 = 'font-bold text-slate-800'
  const td = 'border border-slate-200 px-3 py-2'
  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 text-[15px] leading-relaxed text-slate-700 shadow-sm sm:p-8 print:hidden">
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
