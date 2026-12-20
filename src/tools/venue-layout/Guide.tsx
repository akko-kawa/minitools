import { SCHOOL_ROW_GAP, SEAT_ZONE, THEATER_ROW_PITCH, THEATER_SEAT_PITCH } from './calc'

const ROWS = [
  { name: 'シアター形式', area: '0.8〜1.0㎡', use: '講演会・説明会・式典', note: '最も多く収容できる。メモは取りにくい' },
  { name: 'スクール形式', area: '1.5〜2.0㎡', use: 'セミナー・研修・試験', note: '全員が前方を向き、筆記しやすい' },
  { name: '島型', area: '2.0〜3.0㎡', use: 'グループワーク・ワークショップ', note: '班ごとの議論に最適。前方は見にくい席も' },
  { name: 'ロの字型', area: '2.5〜4.0㎡', use: '会議・意見交換・委員会', note: '全員の顔が見える。大人数には不向き' },
]

const FAQ: [string, string][] = [
  [
    '部屋の寸法がわからず、面積（㎡）や畳数しかわかりません',
    'このツールは部屋の幅と奥行から机の並びを計算するため、縦・横の寸法が必要です。施設の平面図や利用案内に書かれた寸法を確認してください。面積しかわからない場合は縦横の長さを仮に決めて入力すると目安にはなりますが、細長い部屋か正方形に近い部屋かで結果は大きく変わります。入力欄の下には面積と畳数（1畳＝1.62㎡で換算）を表示しているので、施設の案内と照らし合わせられます。',
  ],
  [
    '柱やステージ、出入口がある部屋はどう入力すればいいですか？',
    '部屋は長方形として計算します。ステージや演台、スクリーン前の空きは「前方スペース」を広げて確保してください。柱や扉の前を空けたい場合は「壁際・通路幅」を広げるか、使えない部分を除いた寸法を「部屋の幅」「部屋の奥行」に入れると、実際に近い人数になります。',
  ],
  [
    '参加予定人数が部屋に入りきらないときはどうなりますか？',
    '「参加人数を指定して配置」で最大収容人数を超える人数を入れると、何人オーバーしているかを赤い警告で表示し、図は最大収容人数で描きます。広い部屋に変える、余白を詰める、シアター形式など収容人数の多い形式に変える、といった比較にお使いください。',
  ],
  [
    'ExcelやWordで保存した配置図は、あとから動かせますか？',
    'はい。机・椅子・寸法線がそれぞれ編集できる図形として入っています。図全体はグループ化されているので、まとめて移動でき、図形をもう一度クリックすると1つずつ選んで位置を変えられます。ダウンロード直後に「保護ビュー」で開いた場合は、画面上部の「編集を有効にする」を押してください。',
  ],
]

/** SEO用の解説セクション */
export default function Guide() {
  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 text-[15px] leading-relaxed text-slate-700 shadow-sm sm:p-8">
      <div>
        <h2 className="text-xl font-bold text-slate-800">会場レイアウト＆収容人数シミュレーターの使い方</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>
            「<strong>部屋の幅</strong>」「<strong>部屋の奥行</strong>」に会場の寸法（m）を入れ、「<strong>レイアウト形式</strong>」でスクール形式・ロの字型・島型・シアター形式から選びます。
          </li>
          <li>
            「<strong>配置する人数</strong>」で「最大収容人数で配置」か「参加人数を指定して配置」を選び、「長机のサイズ（cm）」「1卓あたりの着席人数」「前方スペース」「壁際・通路幅」を会場に合わせます。
          </li>
          <li>
            収容人数・必要な机と椅子の数・配置図を確認し、「<strong>Excelで保存</strong>」「<strong>Wordで保存</strong>」「画像(PNG)で保存」で保存するか、「設定URLをコピー」で共有します。
          </li>
        </ol>
      </div>

      <h2 className="text-xl font-bold text-slate-800">会場レイアウトの種類と選び方</h2>
      <p>
        会議室やイベント会場の収容人数は、部屋の広さだけでなく「机と椅子をどう並べるか（レイアウト形式）」によって大きく変わります。
        同じ部屋でも、シアター形式とロの字型では収容人数が3倍以上違うこともあります。目的に合った形式を選びましょう。
      </p>

      <div className="space-y-4">
        <div>
          <h3 className="font-bold text-slate-800">スクール形式（教室型）</h3>
          <p>
            長机を前方に向けて学校の教室のように並べる形式です。全員が講師やスクリーンの方向を向くため、セミナー・研修・資格試験などに向いています。
            筆記やパソコン作業ができる一方、参加者同士のコミュニケーションはとりにくくなります。
          </p>
        </div>
        <div>
          <h3 className="font-bold text-slate-800">ロの字型</h3>
          <p>
            長机を四角形に組み、外側に着席する形式です。参加者全員の顔が見えるため、会議や意見交換会、委員会などに適しています。
            中央が空くため面積あたりの収容人数は少なく、20〜30名程度までの会議で使われることが多い形式です。
          </p>
        </div>
        <div>
          <h3 className="font-bold text-slate-800">島型（グループワーク形式）</h3>
          <p>
            長机を向かい合わせにして「島」をいくつも作る形式です。4〜6名程度の班に分かれて議論や作業をするワークショップ、研修のグループ演習に最適です。
            前方を見るときに体の向きを変える必要がある席が出る点に注意しましょう。
          </p>
        </div>
        <div>
          <h3 className="font-bold text-slate-800">シアター形式（劇場型）</h3>
          <p>
            机を置かずに椅子だけを前方に向けて並べる形式です。最も多くの人数を収容でき、講演会や説明会、式典などに向いています。
            机がないため筆記には不向きですが、短時間のイベントや大人数の集会で重宝します。
          </p>
        </div>
      </div>

      <div>
        <h3 className="mb-2 font-bold text-slate-800">1人あたり必要面積の目安</h3>
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className="border border-slate-200 px-3 py-2">形式</th>
                <th className="border border-slate-200 px-3 py-2">1人あたり面積</th>
                <th className="border border-slate-200 px-3 py-2">主な用途</th>
                <th className="border border-slate-200 px-3 py-2">特徴</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.name}>
                  <td className="whitespace-nowrap border border-slate-200 px-3 py-2 font-medium">{r.name}</td>
                  <td className="whitespace-nowrap border border-slate-200 px-3 py-2">{r.area}</td>
                  <td className="border border-slate-200 px-3 py-2">{r.use}</td>
                  <td className="border border-slate-200 px-3 py-2">{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          ※ 部屋全体の面積を人数で割った一般的な目安です。前方スペースや通路の取り方、柱・扉の位置によって変わります。
        </p>
      </div>

      <div>
        <h3 className="mb-2 font-bold text-slate-800">このツールの計算条件</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>椅子は 45cm 角、机の後ろに {Math.round(SEAT_ZONE * 100)}cm の着席スペースを確保しています。</li>
          <li>スクール形式の前後の机の間隔は {Math.round(SCHOOL_ROW_GAP * 100)}cm（着席＋通行分）。横は通路から3席以内になるよう、6人ごとに通路を入れています。</li>
          <li>シアター形式は座席の横ピッチ {Math.round(THEATER_SEAT_PITCH * 100)}cm、列の前後ピッチ {Math.round(THEATER_ROW_PITCH * 100)}cm、10席ごとに通路を入れています。</li>
          <li>島型は長机2台を向かい合わせた島を、通路幅の間隔で並べています。</li>
          <li>壁際・通路幅は、左右と後方の壁際の余白、および机のブロック間の通路に適用されます。</li>
        </ul>
      </div>

      <div>
        <h3 className="font-bold text-slate-800">よくある質問（FAQ）</h3>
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
          計算結果は机上の目安です。実際の会場では、消防法・施設の定める収容人数の上限、避難経路・非常口の確保、柱や扉・コンセントの位置なども考慮してください。
        </p>
      </div>
    </section>
  )
}
