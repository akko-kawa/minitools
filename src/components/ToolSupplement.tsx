import { guidesForTool } from '../data/guides'
import GuideCard from './GuideCard'

/**
 * ツールページの「関連ツール」の後・解説の前に置く。
 * このツールを使った読み物へのリンク（画面の例は ToolScreenshots で関連ツールの上に表示）
 */
export default function ToolSupplement({ toolId }: { toolId: string }) {
  const related = guidesForTool(toolId)
  if (related.length === 0) return null
  return (
    <section className="space-y-3 print:hidden" aria-label="関連する読み物">
      <h2 className="text-lg font-bold text-slate-800">このツールを使った読み物</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {related.map((g) => (
          <GuideCard key={g.slug} guide={g} />
        ))}
      </div>
    </section>
  )
}
