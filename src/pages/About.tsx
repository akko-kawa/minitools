import { Link } from 'react-router-dom'
import StaticPage from '../components/StaticPage'
import { site } from '../config/site'
import { usePageMeta } from '../hooks/usePageMeta'

export default function About() {
  usePageMeta({
    title: 'このサイトについて・免責事項',
    description: `${site.name}の概要と免責事項、著作権、リンクについて。`,
  })

  return (
    <StaticPage title="このサイトについて">
      <section>
        <p>
          {site.name}は、仕事や暮らしの中の「ちょっとした計算・作図・整理」をブラウザだけで手軽にこなせる、
          無料のミニツールを集めたサイトです。
        </p>
        <ul>
          <li>インストール・会員登録は不要です。</li>
          <li>処理はすべてお使いの端末内で行われ、入力データはサーバーへ送信されません。</li>
          <li>スマートフォンのホーム画面に追加すると、アプリのように起動でき、オフラインでも利用できます。</li>
        </ul>
        <p>
          ツールは順次追加していきます。ご要望は
          <Link to="/contact" className="text-teal-700 underline">
            お問い合わせ
          </Link>
          からお寄せください。
        </p>
      </section>

      <section id="disclaimer">
        <h2>免責事項</h2>
        <p>
          当サイトのツールによる計算結果・図面・情報は、あくまで目安として提供するものです。
          正確性・完全性・有用性について万全を期しておりますが、その内容を保証するものではありません。
        </p>
        <p>
          特に会場レイアウト等の計算結果は、消防法・建築基準法・各施設の規定、避難経路の確保、柱や扉などの実際の条件を考慮したものではありません。
          実際の運用にあたっては、施設管理者や関係法令の定めを必ずご確認ください。
        </p>
        <p>
          当サイトの利用によって生じたいかなる損害・トラブルについても、運営者は一切の責任を負いかねます。
          また、当サイトからリンク等で移動した外部サイトで提供される情報・サービスについても責任を負いません。
        </p>
        <p>当サイトの内容は、予告なく変更・削除される場合があります。</p>
      </section>

      <section>
        <h2>著作権について</h2>
        <p>
          当サイトに掲載されている文章・画像・プログラム等の著作権は運営者に帰属します。
          ただし、各ツールで利用者が作成した図や計算結果は、利用者が自由にご利用いただけます。
        </p>
      </section>

      <section>
        <h2>リンクについて</h2>
        <p>当サイトはリンクフリーです。リンクを行う際の許可や連絡は不要です。</p>
      </section>

      <section>
        <h2>お問い合わせ</h2>
        <p>
          ツールの不具合のご報告やご要望は、
          <Link to="/contact" className="text-teal-700 underline">
            お問い合わせページ
          </Link>
          のフォームよりご連絡ください。個人情報の取り扱いについては
          <Link to="/privacy" className="text-teal-700 underline">
            プライバシーポリシー
          </Link>
          をご覧ください。
        </p>
      </section>
    </StaticPage>
  )
}
