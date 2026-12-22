import { guidesForTool } from '../data/guides'
import { screenshots } from '../data/screenshots'
import GuideCard from './GuideCard'

/**
 * ツールページの「関連ツール」の後・解説の前に置く。
 * ①このツールを使った読み物へのリンク ②実際の画面の例（入力例と結果）
 */
export default function ToolSupplement({ toolId }: { toolId: string }) {
  const related = guidesForTool(toolId)
  const shots = screenshots[toolId] ?? []
  return (
    <>
      {related.length > 0 && (
        <section className="space-y-3 print:hidden" aria-label="関連する読み物">
          <h2 className="text-lg font-bold text-slate-800">このツールを使った読み物</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {related.map((g) => (
              <GuideCard key={g.slug} guide={g} />
            ))}
          </div>
        </section>
      )}

      {shots.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm print:hidden sm:p-6">
          <h2 className="text-lg font-bold text-slate-800">画面の例（入力例と結果）</h2>
          <div className={`grid gap-6 ${shots.length > 1 ? 'md:grid-cols-2' : ''}`}>
            {shots.map((s) => (
              <figure key={s.src} className={shots.length > 1 ? '' : 'mx-auto max-w-lg'}>
                <img
                  src={s.src}
                  width={s.width}
                  height={s.height}
                  alt={s.alt}
                  loading="lazy"
                  decoding="async"
                  className="h-auto w-full rounded-xl border border-slate-200"
                />
                <figcaption className="mt-2 text-sm leading-relaxed text-slate-600">{s.caption}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
