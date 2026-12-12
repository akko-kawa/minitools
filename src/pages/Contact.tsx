import { Link } from 'react-router-dom'
import StaticPage from '../components/StaticPage'
import { site } from '../config/site'
import { usePageMeta } from '../hooks/usePageMeta'

export default function Contact() {
  usePageMeta({
    title: 'お問い合わせ',
    description: `${site.name}へのお問い合わせ方法。ツールの不具合報告・ご要望・ご意見は、お問い合わせフォーム（Googleフォーム）からお送りください。`,
  })

  return (
    <StaticPage title="お問い合わせ">
      <p>
        {site.name}をご利用いただきありがとうございます。
        ツールの不具合のご報告、計算結果についてのご質問、「こんなツールがほしい」といったご要望やご意見は、
        下記のお問い合わせフォームからお寄せください。
      </p>

      <section>
        <h2>お問い合わせ方法</h2>
        {site.contactUrl ? (
          <>
            <p>
              お問い合わせは Google フォームで受け付けています。下のボタンからフォームを開き、
              必要事項をご入力のうえ送信してください（新しいタブで開きます）。
            </p>
            <p className="pt-2">
              <a
                href={site.contactUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center rounded-full bg-teal-600 px-6 py-3 font-medium text-white no-underline hover:bg-teal-700"
              >
                お問い合わせフォームを開く ↗
              </a>
            </p>
          </>
        ) : (
          <p>お問い合わせフォームは現在準備中です。</p>
        )}
        <p>不具合のご報告の際は、次の内容を添えていただけると原因の特定がスムーズです。</p>
        <ul>
          <li>お使いのツール名（またはページのURL）</li>
          <li>入力した内容と、表示された結果・エラーの内容</li>
          <li>お使いの端末とブラウザ（例：iPhone の Safari、Windows の Chrome など）</li>
        </ul>
      </section>

      <section>
        <h2>返信について</h2>
        <p>
          いただいたお問い合わせにはすべて目を通し、サイトやツールの改善に役立てています。
          ただし、運営者の個人運営のため、すべてのお問い合わせに返信できるとは限りません。あらかじめご了承ください。
          返信が必要な場合は、フォームにメールアドレスをご記入ください。
        </p>
        <p>
          また、各ツールの計算結果を個別の事情に当てはめた判断（法令・契約・施設の規定などに関するご相談）にはお答えできません。
          詳しくは
          <Link to="/about#disclaimer" className="text-teal-700 underline">
            免責事項
          </Link>
          をご覧ください。
        </p>
      </section>

      <section>
        <h2>個人情報の取り扱い</h2>
        <p>
          お問い合わせの際にご入力いただいたお名前・メールアドレス等の個人情報は、
          <Link to="/privacy" className="text-teal-700 underline">
            プライバシーポリシー
          </Link>
          に従って適切に取り扱い、お問い合わせへの回答や必要なご連絡のためにのみ利用します。
          なお、フォームは Google LLC が提供する Google フォームを利用しているため、送信内容は Google のサービス上に保存されます。
        </p>
        <p>
          各ツールに入力したデータは、お問い合わせとは関係なく、もともと当サイトのサーバーへ送信されることはありません。
          お問い合わせの本文にも、名簿や個人を特定できる情報は書き込まないようお願いします。
        </p>
      </section>
    </StaticPage>
  )
}
