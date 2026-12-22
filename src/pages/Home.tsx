import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AdSlot from '../components/AdSlot'
import GuideCard from '../components/GuideCard'
import ToolCard from '../components/ToolCard'
import { site } from '../config/site'
import { guides } from '../data/guides'
import { categories, tools, type CategoryId } from '../data/tools'
import { usePageMeta } from '../hooks/usePageMeta'

type Filter = 'all' | CategoryId

export default function Home() {
  usePageMeta({
    description: 'ブラウザだけで使える無料の便利ツール集。インストール不要、入力データはサーバーに送信されません。',
  })
  const [params, setParams] = useSearchParams()
  const [keyword, setKeyword] = useState('')

  // ツールが1件もないカテゴリはタブに出さない（ツールを追加すれば自動で表示される）
  const usedCategories = categories.filter((c) => tools.some((t) => t.category === c.id))

  const catParam = params.get('cat')
  const filter: Filter = usedCategories.some((c) => c.id === catParam) ? (catParam as CategoryId) : 'all'

  const setFilter = (f: Filter) => {
    setParams(f === 'all' ? {} : { cat: f }, { replace: true })
  }

  const visible = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return tools.filter((t) => {
      if (filter !== 'all' && t.category !== filter) return false
      if (!kw) return true
      return [t.title, t.description, ...t.tags].some((s) => s.toLowerCase().includes(kw))
    })
  }, [filter, keyword])

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: 'all', label: 'すべて', count: tools.length },
    ...usedCategories.map((c) => ({
      id: c.id,
      label: `${c.icon} ${c.label}`,
      count: tools.filter((t) => t.category === c.id).length,
    })),
  ]

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-teal-600 to-teal-500 p-6 text-white shadow">
        <h1 className="text-2xl font-bold">ちょっと便利なツールを、ブラウザだけで。</h1>
        <p className="mt-2 text-sm leading-relaxed text-teal-50">
          インストール不要・登録不要の無料ツール集です。計算や作図はすべてお使いの端末の中で行われ、
          入力した内容がサーバーに送信されることはありません。ホーム画面に追加するとオフラインでも使えます。
        </p>
      </section>

      <section aria-label="ツールを探す" className="space-y-3">
        <input
          type="search"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="キーワードで探す（例：会議室、収容人数）"
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
        />
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              aria-pressed={filter === f.id}
              className={`shrink-0 rounded-full border px-4 py-2.5 text-sm font-medium transition ${
                filter === f.id
                  ? 'border-teal-600 bg-teal-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-teal-400'
              }`}
            >
              {f.label}
              <span className={`ml-1.5 text-xs ${filter === f.id ? 'text-teal-100' : 'text-slate-400'}`}>{f.count}</span>
            </button>
          ))}
        </div>
      </section>

      <section aria-label="ツール一覧">
        {visible.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {visible.map((t) => (
              <ToolCard key={t.id} tool={t} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            {keyword ? '該当するツールが見つかりませんでした。' : 'このカテゴリのツールは準備中です。お楽しみに！'}
          </p>
        )}
      </section>

      <section aria-label="読み物" className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-800">読み物</h2>
          <Link to="/guides" className="text-sm text-teal-700 underline">
            すべて見る
          </Link>
        </div>
        <p className="text-sm text-slate-500">ツールで実際に計算した例と図表で、仕事の段取りに役立つ考え方を解説しています。</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {guides.map((g) => (
            <GuideCard key={g.slug} guide={g} />
          ))}
        </div>
      </section>

      <AdSlot slot="home-bottom" label="広告（トップ下部）" />

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 text-[15px] leading-relaxed text-slate-700">
        <h2 className="text-lg font-bold text-slate-800">{site.name}について</h2>
        <p>
          {site.name}は、仕事や暮らしの中で「ちょっと計算したい」「さっと図や表にしたい」ときに、
          ブラウザを開くだけで使える無料ツールを集めたサイトです。
          たとえば、会議やセミナーの幹事が会場に何人入るかを確かめたいとき、事務担当者が祝日を考慮して締切日を逆算したいとき、
          旅行や飲み会のあとに立て替えた費用を精算したいとき、防災やキャンプに備えてポータブル電源が何時間もつかを知りたいとき──
          そんな場面ですぐに答えが出せるよう、用途をしぼったツールを用意しています。
        </p>
        <p>
          使い方はかんたんです。上の一覧から目的のツールを選び、画面の案内に沿って数値や日付を入力するだけで、結果がその場で表示されます。
          多くのツールは、設定をURLにして共有したり、結果をコピー・印刷したり、Excel形式で保存したりできます。
          各ツールのページ下部には、計算の考え方やよくある質問をまとめた解説も載せています。
        </p>
        <p>
          計算はすべてお使いの端末の中で行い、入力した内容がサーバーに送信されることはありません。会員登録も不要です。
          ツールは順次追加していきますので、「こんなツールがほしい」というご要望があれば
          <Link to="/contact" className="text-teal-700 underline">
            お問い合わせ
          </Link>
          からお気軽にお寄せください。
        </p>
      </section>
    </div>
  )
}
