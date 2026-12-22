import { Link } from 'react-router-dom'
import GuideCard from '../components/GuideCard'
import { guides } from '../data/guides'
import { usePageMeta } from '../hooks/usePageMeta'

export default function Guides() {
  usePageMeta({
    title: '読み物｜会議室の収容人数・年間休日数・締切の数え方・研修準備の実例',
    description:
      '会議室の収容人数の比較、会社の年間カレンダーと休日数の決め方、締切が土日祝のときの数え方、研修準備の流れなど、仕事の段取りに役立つ解説記事。ツールで実際に計算した例と図表つきです。',
  })
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold leading-tight">読み物</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          ツールを使うときに知っておくと役立つ考え方を、実際に計算した例と図表でまとめています。数値は記事内に書いた条件でツールを使って計算したもので、法令・統計は公的な出典にリンクしています。
        </p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        {guides.map((g) => (
          <GuideCard key={g.slug} guide={g} />
        ))}
      </div>
      <p className="text-sm text-slate-500">
        記事の誤りや、取り上げてほしいテーマは
        <Link to="/contact" className="text-teal-700 underline">
          お問い合わせ
        </Link>
        からお知らせください。
      </p>
    </div>
  )
}
