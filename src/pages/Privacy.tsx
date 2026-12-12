import { Link } from 'react-router-dom'
import StaticPage from '../components/StaticPage'
import { site } from '../config/site'
import { usePageMeta } from '../hooks/usePageMeta'

export default function Privacy() {
  usePageMeta({
    title: 'プライバシーポリシー',
    description: `${site.name}における個人情報・Cookie・広告配信・アクセス解析の取り扱いについて。`,
  })

  return (
    <StaticPage title="プライバシーポリシー">
      <p>
        {site.name}（以下「当サイト」）は、利用者の個人情報の取り扱いについて、以下のとおりプライバシーポリシーを定めます。
      </p>

      <section>
        <h2>ツールで入力されたデータについて</h2>
        <p>
          当サイトで提供するツールは、すべてお使いのブラウザ内で処理が完結するよう設計されています。
          ツールに入力された数値・文字などのデータが当サイトのサーバーへ送信・保存されることはありません。
          ただし、共有用URLの機能を利用した場合、設定内容がURLに含まれますので、URLの共有先にはご注意ください。
        </p>
      </section>

      <section>
        <h2>広告の配信について</h2>
        <p>
          当サイトでは、第三者配信の広告サービス「Google アドセンス（Google AdSense）」を利用しています（予定を含みます）。
          Google などの第三者配信事業者は、Cookie を使用して、利用者が当サイトや他のウェブサイトに過去にアクセスした際の情報に基づいて広告を配信します。
        </p>
        <p>
          Google が広告 Cookie を使用することにより、利用者が当サイトや他のサイトにアクセスした際の情報に基づいて、
          Google やそのパートナーが適切な広告を表示できます。
        </p>
        <p>
          利用者は、
          <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer" className="text-teal-700 underline">
            Google の広告設定
          </a>
          でパーソナライズ広告を無効にできます。また、
          <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer" className="text-teal-700 underline">
            www.aboutads.info
          </a>
          にアクセスすれば、パーソナライズ広告に使われる第三者配信事業者の Cookie を無効にできます。
        </p>
        <p>
          Google による広告での Cookie の取り扱いについては、
          <a href="https://policies.google.com/technologies/ads?hl=ja" target="_blank" rel="noopener noreferrer" className="text-teal-700 underline">
            Google の広告に関するポリシー
          </a>
          をご確認ください。
        </p>
      </section>

      <section>
        <h2>Cookie（クッキー）について</h2>
        <p>
          Cookie とは、ウェブサイトを利用したときに、ブラウザとサーバーとの間で送受信した利用履歴や入力内容などを、
          利用者のコンピュータに保存しておく仕組みです。Cookie には氏名・住所・メールアドレス・電話番号など
          個人を特定する情報は含まれません。
        </p>
        <p>
          利用者はブラウザの設定により Cookie の受け取りを拒否することができます。
          その場合、当サイトの一部機能や広告表示に影響が生じることがあります。
        </p>
      </section>

      <section>
        <h2>アクセス解析ツールについて</h2>
        <p>
          当サイトでは、サービス向上のため Google によるアクセス解析ツール「Google アナリティクス」を利用する場合があります。
          Google アナリティクスはトラフィックデータの収集のために Cookie を使用しています。
          このトラフィックデータは匿名で収集されており、個人を特定するものではありません。
        </p>
        <p>
          この機能は Cookie を無効にすることで収集を拒否できます。詳しくは
          <a href="https://marketingplatform.google.com/about/analytics/terms/jp/" target="_blank" rel="noopener noreferrer" className="text-teal-700 underline">
            Google アナリティクス利用規約
          </a>
          および
          <a href="https://policies.google.com/privacy?hl=ja" target="_blank" rel="noopener noreferrer" className="text-teal-700 underline">
            Google プライバシーポリシー
          </a>
          をご確認ください。
        </p>
      </section>

      <section>
        <h2>個人情報の利用目的</h2>
        <p>
          お問い合わせの際に、お名前やメールアドレス等の個人情報をご入力いただく場合があります。
          これらの情報は、お問い合わせへの回答や必要な情報のご連絡のためにのみ利用し、それ以外の目的では利用しません。
        </p>
        <p>
          お問い合わせは
          <Link to="/contact" className="text-teal-700 underline">
            お問い合わせページ
          </Link>
          のフォーム（Google LLC が提供する Google フォーム）で受け付けており、送信内容は Google のサービス上に保存されます。
        </p>
      </section>

      <section>
        <h2>個人情報の第三者への開示</h2>
        <p>当サイトでは、個人情報を適切に管理し、以下に該当する場合を除いて第三者に開示することはありません。</p>
        <ul>
          <li>本人の同意がある場合</li>
          <li>法令に基づき開示が求められた場合</li>
        </ul>
      </section>

      <section>
        <h2>プライバシーポリシーの変更</h2>
        <p>
          当サイトは、個人情報に関して適用される日本の法令を遵守するとともに、本ポリシーの内容を適宜見直し、その改善に努めます。
          修正された最新のプライバシーポリシーは常に本ページにて開示されます。
        </p>
      </section>

      <p className="text-sm text-slate-500">
        制定日：2026年11月30日
        <br />
        改定日：2026年12月12日
        <br />
        運営者：{site.operator}
      </p>
    </StaticPage>
  )
}
