import { screenshots } from '../data/screenshots'

/**
 * ツールページの広告の後・「関連ツール」の前に置く。
 * 実際の画面の例（入力例と結果）
 */
export default function ToolScreenshots({ toolId }: { toolId: string }) {
  const shots = screenshots[toolId] ?? []
  if (shots.length === 0) return null
  return (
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
  )
}
