import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AdSlot from '../components/AdSlot'
import ToolCard from '../components/ToolCard'
import { categories, tools, type CategoryId } from '../data/tools'
import { usePageMeta } from '../hooks/usePageMeta'

type Filter = 'all' | CategoryId

export default function Home() {
  usePageMeta({
    description: 'ブラウザだけで使える無料の便利ツール集。インストール不要、入力データはサーバーに送信されません。',
  })
  const [params, setParams] = useSearchParams()
  const [keyword, setKeyword] = useState('')

  const catParam = params.get('cat')
  const filter: Filter = categories.some((c) => c.id === catParam) ? (catParam as CategoryId) : 'all'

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
    ...categories.map((c) => ({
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

      <AdSlot slot="home-bottom" label="広告（トップ下部）" />
    </div>
  )
}
