import type { ComponentType } from 'react'
import About from '../pages/About'
import Contact from '../pages/Contact'
import Guides from '../pages/Guides'
import Home from '../pages/Home'
import Privacy from '../pages/Privacy'
import { guides } from './guides'
import { tools } from './tools'

/**
 * サイトの全ページ一覧（★唯一の管理場所）。
 * ここから ①ルーティング（App.tsx） ②ビルド時の事前生成HTML ③sitemap.xml がすべて作られる。
 * ツールは tools.ts に追加すれば自動でここに入る。固定ページを増やすときだけここを編集する。
 */
export interface SiteRoute {
  /** 先頭スラッシュ付き・末尾スラッシュなし（トップは '/'） */
  path: string
  component: ComponentType & { preload?: () => Promise<void> }
  /** sitemap の lastmod（YYYY-MM-DD） */
  lastmod: string
  changefreq: 'weekly' | 'monthly' | 'yearly'
  priority: string
}

export const routes: SiteRoute[] = [
  { path: '/', component: Home, lastmod: '2026-12-22', changefreq: 'weekly', priority: '1.0' },
  ...tools.map(
    (t): SiteRoute => ({
      path: t.path,
      component: t.component,
      lastmod: t.updatedAt ?? t.publishedAt ?? '2026-11-30',
      changefreq: 'monthly',
      priority: '0.8',
    }),
  ),
  {
    path: '/guides',
    component: Guides,
    lastmod: guides.map((g) => g.updatedAt ?? g.publishedAt).sort().reverse()[0],
    changefreq: 'weekly',
    priority: '0.6',
  },
  ...guides.map(
    (g): SiteRoute => ({
      path: g.path,
      component: g.component,
      lastmod: g.updatedAt ?? g.publishedAt,
      changefreq: 'monthly',
      priority: '0.7',
    }),
  ),
  { path: '/about', component: About, lastmod: '2026-12-22', changefreq: 'yearly', priority: '0.3' },
  { path: '/privacy', component: Privacy, lastmod: '2026-12-12', changefreq: 'yearly', priority: '0.3' },
  { path: '/contact', component: Contact, lastmod: '2026-12-12', changefreq: 'yearly', priority: '0.3' },
]

/** pathname（末尾スラッシュ・クエリ無視）に一致するページ */
export function findRoute(pathname: string): SiteRoute | undefined {
  const p = pathname.replace(/\/+$/, '') || '/'
  return routes.find((r) => r.path === p)
}
