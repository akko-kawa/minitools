import Article, { DataTable, Figure, HBarChart, Note, Shot, ToolLink } from '../Article'

const SLUG = 'meeting-room-capacity'

/** 会場レイアウトツール（venue-layout）で計算した最大収容人数。長机180×45cm・3人掛け、前方2m、通路0.9m */
const ROOMS: { room: string; area: number; school: number; hollow: number; island: number; theater: number }[] = [
  { room: '6m×5m', area: 30, school: 6, hollow: 6, island: 6, theater: 16 },
  { room: '8m×6m', area: 48, school: 12, hollow: 12, island: 12, theater: 30 },
  { room: '10m×7m', area: 70, school: 36, hollow: 24, island: 18, theater: 70 },
  { room: '12m×9m', area: 108, school: 48, hollow: 42, island: 48, theater: 126 },
  { room: '15m×10m', area: 150, school: 90, hollow: 48, island: 60, theater: 176 },
  { room: '18m×12m', area: 216, school: 126, hollow: 66, island: 108, theater: 280 },
]

const per = (area: number, n: number) => (n > 0 ? (area / n).toFixed(2) : '—')
const tatami = (area: number) => Math.round(area / 1.62)

const DIAGRAMS = [
  { layout: 'school', label: 'スクール形式', n: 48, h: 594 },
  { layout: 'hollow', label: 'ロの字型', n: 42, h: 594 },
  { layout: 'island', label: '島型', n: 48, h: 594 },
  { layout: 'theater', label: 'シアター形式', n: 126, h: 594 },
] as const

export default function MeetingRoomCapacity() {
  return (
    <Article
      slug={SLUG}
      metaTitle="会議室の収容人数の目安｜広さ別・レイアウト別（スクール・ロの字・島型・シアター）の比較"
      lead={
        <>
          <p>
            「この会議室に何人入りますか？」という質問には、部屋の面積だけでは答えられません。同じ部屋でも、机を並べるスクール形式と、椅子だけのシアター形式では、座れる人数が約2〜3倍違います。
          </p>
          <p className="mt-2">
            この記事では、6つの広さの部屋について、4つのレイアウトでの最大人数を
            <ToolLink id="venue-layout">会場レイアウト＆収容人数シミュレーター</ToolLink>
            で実際に計算し、表とグラフで比べました。机の大きさや通路幅を変えたときに人数がどう変わるかも載せています。
          </p>
        </>
      }
      sources={[
        { label: '東京消防庁「関係法令」（火災予防条例へのリンク）', url: 'https://www.tfd.metro.tokyo.lg.jp/lfe/office_adv/hourei_index.html', note: '2026年12月22日確認' },
        { label: '東京都例規集「火災予防条例」', url: 'https://www.reiki.metro.tokyo.lg.jp/reiki/reiki_honbun/g101RG00002311.html', note: '2026年12月22日確認' },
      ]}
    >
      <h2>計算の条件</h2>
      <p>すべての部屋で、次の条件をそろえて計算しています。</p>
      <ul>
        <li>長机：幅180cm×奥行45cm、1台に3人掛け（シアター形式は椅子だけ）</li>
        <li>前方スペース（演台・スクリーン用）：奥行2m</li>
        <li>壁ぎわと通路の幅：90cm（人がすれ違える幅の目安）</li>
        <li>スクール形式は、通路から3席以内に座れるよう、横に並べる机を2台（6人）ごとに通路で区切る</li>
        <li>シアター形式は、椅子の間隔を横50cm・前後90cmとし、10席ごとに通路を入れる</li>
      </ul>
      <p>
        柱・扉・窓、プロジェクターの位置などは考えていません。実際に入る人数は、ここから少し減ると考えてください。
      </p>

      <h2>広さ別・レイアウト別の最大収容人数（比較表）</h2>
      <DataTable
        caption="最大収容人数（人）"
        head={['部屋の広さ', '面積', 'スクール', 'ロの字', '島型', 'シアター']}
        rows={ROOMS.map((r) => [r.room, `${r.area}㎡（約${tatami(r.area)}畳）`, r.school, r.hollow, r.island, r.theater])}
      />
      <p>表から、次の3つのことが読み取れます。</p>
      <ol>
        <li>
          <strong>シアター形式は、スクール形式の約2〜3倍入る。</strong>12m×9mの部屋では、スクール形式48人に対してシアター形式は126人です。資料に書き込まない講演会なら、机をなくすのがいちばん人数を増やせる方法です。
        </li>
        <li>
          <strong>ロの字型は、部屋が広くなっても人数があまり増えない。</strong>ロの字は「外周」にしか座らないため、面積が2倍になっても人数は2倍になりません。18m×12mでもロの字は66人で、スクール形式（126人）の半分ほどです。
        </li>
        <li>
          <strong>小さな部屋ほど1人あたりの面積が大きくなる。</strong>前方スペース（2m）と壁ぎわの通路は、部屋の大きさに関係なく必要です。そのため30㎡の部屋では、この条件だと机つきで6人しか座れません。
        </li>
      </ol>

      <Figure caption="12m×9m（108㎡）の部屋での最大収容人数。机を使わないシアター形式が突出して多い。">
        <HBarChart
          label="12m×9mの部屋での、レイアウト別の最大収容人数"
          unit="人"
          data={[
            { label: 'シアター形式', value: 126 },
            { label: 'スクール形式', value: 48 },
            { label: '島型', value: 48 },
            { label: 'ロの字型', value: 42 },
          ]}
        />
      </Figure>

      <h2>同じ部屋でも、配置図で見ると違いがわかる</h2>
      <p>
        12m×9mの部屋で、それぞれのレイアウトを最大人数で並べた配置図です（ツールの画面をそのまま切り出したもの。上側が前方です）。
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {DIAGRAMS.map((d) => (
          <Figure key={d.layout} caption={`${d.label}：最大${d.n}人`}>
            <Shot
              src={`/screenshots/guide-room-12x9-${d.layout}.webp`}
              width={750}
              height={d.h}
              alt={`12m×9mの部屋に${d.label}で${d.n}人分の机と椅子を並べた配置図`}
            />
          </Figure>
        ))}
      </div>

      <h2>1人あたりの面積の目安</h2>
      <p>
        「1人あたり何㎡」で考えると、別の部屋にも当てはめやすくなります。上の計算結果から、1人あたりの面積を出すと次のとおりです。
      </p>
      <DataTable
        caption="1人あたりの面積（㎡／人）"
        head={['部屋の広さ', 'スクール', 'ロの字', '島型', 'シアター']}
        rows={ROOMS.map((r) => [r.room, per(r.area, r.school), per(r.area, r.hollow), per(r.area, r.island), per(r.area, r.theater)])}
      />
      <p>
        100㎡以上の部屋では、<strong>スクール形式はおよそ1.7〜2.3㎡</strong>、<strong>島型は2.0〜2.5㎡</strong>、<strong>シアター形式は0.8〜0.9㎡</strong>に1人です。
        ここから、たとえば「100㎡の部屋でスクール形式なら、1人2㎡として50人前後」と見当をつけられます。
        ただし、100㎡未満の部屋やロの字型では、この目安より多くの面積が必要です（10m×7mの島型は1人3.89㎡）。見当をつけたら、最後は実際の寸法で計算して確かめましょう。
      </p>

      <h2>机・通路の条件を変えると、何人変わる？</h2>
      <p>12m×9mの部屋で、条件を1つずつ変えて計算し直しました。</p>
      <DataTable
        caption="12m×9mの部屋での最大収容人数（人）"
        head={['条件', 'スクール', 'ロの字', '島型', 'シアター']}
        rows={[
          ['基準（180×45cm・3人掛け・通路90cm・前方2m）', 48, 42, 48, 126],
          ['2人掛けにする', 40, 28, 32, 126],
          ['奥行60cmの机にする', 48, 42, 48, 126],
          ['通路を120cmに広げる', 48, 36, 36, 96],
          ['前方スペースを3mにする', 36, 36, 48, 108],
        ]}
      />
      <ul>
        <li>
          <strong>2人掛けにすると、スクール形式で8人、ロの字型で14人減ります。</strong>180cmの机に3人だと1人60cmで、ノートパソコンを広げると窮屈です。PCを使う研修なら2人掛けで計算しておくと安心です。
        </li>
        <li>
          <strong>通路を広げると、シアター形式は30人減ります。</strong>通路は列ごと・ブロックごとに入るので、幅を少し広げるだけで座席が何列分も消えます。
        </li>
        <li>
          <strong>前方スペースを1m広げると、スクール形式は1列（12人）減ります。</strong>演台やスクリーンの大きさは、早めに決めておきましょう。
        </li>
        <li>この部屋では、机の奥行を45cmから60cmにしても人数は変わりませんでした。列の間隔に余裕があったためで、部屋によっては1列減ることもあります。</li>
      </ul>

      <h2>人数を決めるときの注意点</h2>
      <ul>
        <li>
          <strong>施設が決めている定員を優先する。</strong>貸し会議室や公共施設には、レイアウトごとの定員が決められていることがあります。計算結果がそれより多くても、定員を超えて使うことはできません。
        </li>
        <li>
          <strong>客席の通路には、条例の決まりがある場合がある。</strong>劇場や集会場の客席の通路の幅・椅子を並べてよい数などは、各自治体の火災予防条例で定められています（東京都の場合は「火災予防条例」）。大きな会場で椅子を並べるときは、施設の管理者に確認してください。
        </li>
        <li>
          <strong>受付・荷物置き・配布物の机の場所も取っておく。</strong>計算では部屋をすべて座席に使っています。部屋の後ろに受付や資料の机を置くなら、部屋の奥行を1〜2m短くして計算すると実際に近くなります。
        </li>
      </ul>

      <Note>
        この記事の数値は、上の条件で
        <ToolLink id="venue-layout">会場レイアウト＆収容人数シミュレーター</ToolLink>
        を使って計算した結果です。部屋の寸法・机のサイズ・通路幅を入れると、同じ方法でご自分の部屋の人数と配置図を確かめられます。
      </Note>
    </Article>
  )
}
