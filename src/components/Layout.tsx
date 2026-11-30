import { Suspense, useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { site } from '../config/site'

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      // 遅延読込ページでも要素が描画されてからスクロールする
      const id = decodeURIComponent(hash.slice(1))
      const t = window.setTimeout(() => document.getElementById(id)?.scrollIntoView(), 50)
      return () => window.clearTimeout(t)
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

function Loading() {
  return <div className="py-20 text-center text-sm text-slate-400">読み込み中…</div>
}

export default function Layout() {
  const { pathname } = useLocation()
  const year = new Date().getFullYear()
  const years = year > site.copyrightSince ? `${site.copyrightSince}–${year}` : `${year}`

  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollToTop />
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur print:hidden">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2 font-bold text-slate-800">
            <img src="/favicon.svg" alt="" className="h-7 w-7" />
            <span>{site.name}</span>
          </Link>
          {pathname !== '/' && (
            <Link
              to="/"
              className="rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
            >
              ← ツール一覧
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 print:max-w-none print:p-0">
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>

      <footer className="border-t border-slate-200 bg-white print:hidden">
        <div className="mx-auto max-w-5xl px-4 py-6 text-sm text-slate-500">
          <nav className="mb-3 flex flex-wrap gap-x-5 gap-y-2">
            <Link to="/" className="hover:text-slate-800">トップ</Link>
            <Link to="/about" className="hover:text-slate-800">このサイトについて</Link>
            <Link to="/about#disclaimer" className="hover:text-slate-800">免責事項</Link>
            <Link to="/privacy" className="hover:text-slate-800">プライバシーポリシー</Link>
            {site.contactUrl ? (
              <a href={site.contactUrl} target="_blank" rel="noopener noreferrer" className="hover:text-slate-800">
                お問い合わせ ↗
              </a>
            ) : (
              <span className="text-slate-400">お問い合わせ（準備中）</span>
            )}
          </nav>
          <p>© {years} {site.name}</p>
        </div>
      </footer>
    </div>
  )
}
