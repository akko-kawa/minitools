/**
 * ビルド時の事前生成（プリレンダリング）用エントリ。ブラウザでは読み込まれない。
 * vite.config.ts の prerender プラグインが SSR ビルド結果（dist-ssr/entry-server.js）を読み込み、
 * 各ページの本文とメタ情報を HTML に書き出す。
 */
import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import { AppRoutes } from './App'
import { site } from './config/site'
import { routes, findRoute } from './data/routes'
import { PageMetaCollector, type CollectedMeta } from './hooks/usePageMeta'

/** 404.html 用に描画するURL（どのルートにも一致しない） */
export const NOT_FOUND_PATH = '/__not-found__'

export const paths = routes.map((r) => r.path)

export async function render(path: string): Promise<{ html: string; meta: CollectedMeta }> {
  await findRoute(path)?.component.preload?.()
  const meta: CollectedMeta = {}
  const html = renderToString(
    <StrictMode>
      <PageMetaCollector.Provider value={meta}>
        <StaticRouter location={path}>
          <AppRoutes />
        </StaticRouter>
      </PageMetaCollector.Provider>
    </StrictMode>,
  )
  return { html, meta }
}

export function sitemapXml(): string {
  const base = site.url.replace(/\/+$/, '')
  const urls = routes
    .map(
      (r) =>
        `  <url>\n    <loc>${base}${r.path}</loc>\n    <lastmod>${r.lastmod}</lastmod>\n` +
        `    <changefreq>${r.changefreq}</changefreq>\n    <priority>${r.priority}</priority>\n  </url>`,
    )
    .join('\n')
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<!-- ビルド時に src/data/routes.ts から自動生成 -->\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  )
}
