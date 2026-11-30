import type { ReactNode } from 'react'

/** プライバシーポリシー等の文章ページ用の共通ラッパー */
export default function StaticPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h1 className="mb-6 text-2xl font-bold">{title}</h1>
      <div className="space-y-6 text-[15px] leading-relaxed text-slate-700 [&_h2]:mb-2 [&_h2]:mt-8 [&_h2]:border-l-4 [&_h2]:border-teal-500 [&_h2]:pl-3 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-800 [&_li]:ml-5 [&_li]:list-disc [&_p]:my-2">
        {children}
      </div>
    </article>
  )
}
