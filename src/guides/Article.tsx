import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import AdSlot from '../components/AdSlot'
import GuideCard from '../components/GuideCard'
import PageDates from '../components/PageDates'
import ToolCard from '../components/ToolCard'
import { guides } from '../data/guides'
import { tools } from '../data/tools'
import { usePageMeta } from '../hooks/usePageMeta'

export interface Source {
  label: string
  url: string
  /** 例：'2026年12月22日確認' */
  note?: string
}

/** 読み物ページの共通レイアウト（h1・日付・本文・広告・関連ツール・出典・ほかの読み物） */
export default function Article({
  slug,
  metaTitle,
  lead,
  children,
  sources,
}: {
  slug: string
  /** 検索用タイトル（サイト名は自動で付く） */
  metaTitle: string
  lead: ReactNode
  children: ReactNode
  sources?: Source[]
}) {
  const g = guides.find((x) => x.slug === slug)!
  usePageMeta({ title: metaTitle, description: g.description })
  const related = tools.filter((t) => g.tools.includes(t.id))
  const others = guides.filter((x) => x.slug !== slug)

  return (
    <div className="space-y-6">
      <nav aria-label="パンくずリスト" className="text-xs text-slate-500">
        <Link to="/" className="hover:text-slate-800">トップ</Link>
        <span className="mx-1.5">›</span>
        <Link to="/guides" className="hover:text-slate-800">読み物</Link>
      </nav>

      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <header className="mb-6 border-b border-slate-100 pb-5">
          <h1 className="text-2xl font-bold leading-tight text-slate-800">{g.title}</h1>
          <PageDates published={g.publishedAt} updated={g.updatedAt} />
          <div className="mt-4 text-[15px] leading-relaxed text-slate-700">{lead}</div>
        </header>
        <div className="space-y-5 text-[15px] leading-relaxed text-slate-700 [&_h2]:mt-10 [&_h2]:border-l-4 [&_h2]:border-teal-500 [&_h2]:pl-3 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-slate-800 [&_h3]:mt-6 [&_h3]:font-bold [&_h3]:text-slate-800 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6">
          {children}
        </div>

        {sources && sources.length > 0 && (
          <section className="mt-10 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            <h2 className="mb-2 font-bold text-slate-800">出典・参考</h2>
            <ul className="list-disc space-y-1 pl-5">
              {sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-all text-teal-700 underline">
                    {s.label}
                  </a>
                  {s.note && <span className="ml-1 text-slate-500">（{s.note}）</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>

      <AdSlot slot={`guide-${slug}-bottom`} label="広告（記事下部）" />

      <section className="space-y-3" aria-label="この記事で使ったツール">
        <h2 className="text-lg font-bold text-slate-800">この記事で使ったツール</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {related.map((t) => (
            <ToolCard key={t.id} tool={t} />
          ))}
        </div>
      </section>

      <section className="space-y-3" aria-label="ほかの読み物">
        <h2 className="text-lg font-bold text-slate-800">ほかの読み物</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {others.map((x) => (
            <GuideCard key={x.slug} guide={x} />
          ))}
        </div>
      </section>
    </div>
  )
}

/** 本文中の図・画像（キャプション付き） */
export function Figure({ children, caption }: { children: ReactNode; caption: ReactNode }) {
  return (
    <figure className="my-6">
      {children}
      <figcaption className="mt-2 text-sm leading-relaxed text-slate-500">{caption}</figcaption>
    </figure>
  )
}

export function Shot({ src, width, height, alt }: { src: string; width: number; height: number; alt: string }) {
  return (
    <img
      src={src}
      width={width}
      height={height}
      alt={alt}
      loading="lazy"
      decoding="async"
      className="mx-auto h-auto w-full max-w-xl rounded-xl border border-slate-200"
    />
  )
}

/** 表（スマホでは横にスクロール。ページ自体は横に広がらない） */
export function DataTable({
  head,
  rows,
  caption,
  align,
}: {
  head: string[]
  rows: ReactNode[][]
  caption?: string
  /** 列ごとの寄せ（省略時は1列目のみ左、ほかは右） */
  align?: ('left' | 'right' | 'center')[]
}) {
  const al = (i: number) => align?.[i] ?? (i === 0 ? 'left' : 'right')
  const cls = { left: 'text-left', right: 'text-right', center: 'text-center' } as const
  return (
    <div className="my-4 overflow-x-auto">
      <table className="w-full min-w-[420px] border-collapse text-sm">
        {caption && <caption className="mb-2 text-left text-sm font-bold text-slate-700">{caption}</caption>}
        <thead>
          <tr className="bg-slate-50">
            {head.map((h, i) => (
              <th key={i} className={`border border-slate-200 px-2 py-1.5 font-bold ${cls[al(i)]}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri}>
              {r.map((c, i) => (
                <td key={i} className={`border border-slate-200 px-2 py-1.5 ${cls[al(i)]} ${i > 0 ? 'tabular-nums' : ''}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * 1系列の横棒グラフ（SVG。値は棒の右に直接表示）。
 * 色は属性で指定（Tailwind クラスに頼らない）。同じ数値は必ず表でも載せる。
 */
export function HBarChart({
  data,
  unit,
  max,
  label,
  highlight,
}: {
  data: { label: string; value: number }[]
  unit: string
  max?: number
  /** スクリーンリーダー向けの説明 */
  label: string
  /** 強調する行のラベル */
  highlight?: string[]
}) {
  const rowH = 30
  const labelW = 150
  const chartW = 300
  const valueW = 70
  const W = labelW + chartW + valueW
  const H = data.length * rowH + 8
  const m = max ?? Math.max(...data.map((d) => d.value))
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full max-w-xl" style={{ fontFamily: 'inherit' }}>
      <line x1={labelW} y1={0} x2={labelW} y2={H - 4} stroke="#cbd5e1" strokeWidth={1} />
      {data.map((d, i) => {
        const y = i * rowH + 6
        const w = m > 0 ? Math.max(2, (d.value / m) * chartW) : 0
        const hl = highlight?.includes(d.label)
        return (
          <g key={d.label}>
            <title>{`${d.label}：${d.value.toLocaleString('ja-JP')}${unit}`}</title>
            <text x={labelW - 8} y={y + 13} textAnchor="end" fontSize={12} fill="#334155">
              {d.label}
            </text>
            <rect x={labelW} y={y} width={w} height={18} rx={4} fill={hl ? '#0f766e' : '#14b8a6'} />
            <text x={labelW + w + 6} y={y + 13} fontSize={12} fontWeight={700} fill="#1e293b">
              {d.value.toLocaleString('ja-JP')}
              {unit}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/** 補足・注意のボックス */
export function Note({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  const c = tone === 'warn' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-teal-100 bg-teal-50 text-teal-900'
  return <div className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${c}`}>{children}</div>
}

/** 本文中のツールへのリンク */
export function ToolLink({ id, children }: { id: string; children?: ReactNode }) {
  const t = tools.find((x) => x.id === id)
  if (!t) return <>{children}</>
  return (
    <Link to={t.path} className="font-medium text-teal-700 underline">
      {children ?? t.title}
    </Link>
  )
}
