import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Plugin } from 'vite'
import { site } from './src/config/site'

const SSR_OUT_DIR = 'dist-ssr'

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

interface SsrModule {
  paths: string[]
  NOT_FOUND_PATH: string
  render(path: string): Promise<{
    html: string
    meta: { title?: string; description?: string; canonical?: string | null; noindex?: boolean }
  }>
  sitemapXml(): string
}

/**
 * 全ページの事前生成（JavaScript を実行しないクローラーにも本文とページ固有のメタ情報を見せる）。
 * 先に `vite build --ssr src/entry-server.tsx` で作った dist-ssr/entry-server.js を読み込み、
 * src/data/routes.ts の各ページを renderToString して、ビルド後の index.html を雛形に書き出す。
 *   /             → index.html
 *   /tools/x      → tools/x.html（Cloudflare Pages は /tools/x で tools/x.html を返す）
 *   一致しないURL → 404.html（Cloudflare Pages はこれを HTTP 404 で返す。noindex・canonical なし）
 * あわせて sitemap.xml も同じルート一覧から生成する。
 * generateBundle で出力するので、PWA のプリキャッシュにも含まれる。
 */
function prerender(): Plugin {
  return {
    name: 'prerender',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_, bundle) {
      const entry = bundle['index.html']
      if (!entry || entry.type !== 'asset') return
      const ssrEntry = resolve(SSR_OUT_DIR, 'entry-server.js')
      if (!existsSync(ssrEntry)) {
        this.error(`${ssrEntry} がありません。npm run build（SSRビルド→クライアントビルド）で実行してください。`)
      }
      const ssr: SsrModule = await import(pathToFileURL(ssrEntry).href)
      const template = String(entry.source)

      const page = async (path: string) => {
        const { html, meta } = await ssr.render(path)
        if (html.includes('読み込み中…')) this.error(`${path} の本文が描画されていません（遅延読込が未完了）`)
        if (!meta.title) this.error(`${path} で usePageMeta が呼ばれていません`)
        const title = escapeHtml(meta.title)
        let out = template
          .replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
          .replace('<div id="root"></div>', `<div id="root">${html}</div>`)
        if (meta.description) {
          out = out.replace(
            /<meta name="description" content="[^"]*"\s*\/?>/,
            `<meta name="description" content="${escapeHtml(meta.description)}" />`,
          )
        }
        const desc = out.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? ''
        const tags = [
          `<meta property="og:type" content="website" />`,
          `<meta property="og:site_name" content="${escapeHtml(site.name)}" />`,
          `<meta property="og:title" content="${title}" />`,
          `<meta property="og:description" content="${desc}" />`,
          ...(meta.canonical
            ? [`<link rel="canonical" href="${meta.canonical}" />`, `<meta property="og:url" content="${meta.canonical}" />`]
            : []),
          ...(meta.noindex ? [`<meta name="robots" content="noindex" />`] : []),
        ]
        return out.replace(/\s*<\/head>/, `\n    ${tags.join('\n    ')}\n  </head>`)
      }

      for (const path of ssr.paths) {
        const html = await page(path)
        if (path === '/') entry.source = html
        else this.emitFile({ type: 'asset', fileName: `${path.replace(/^\/+/, '')}.html`, source: html })
      }
      this.emitFile({ type: 'asset', fileName: '404.html', source: await page(ssr.NOT_FOUND_PATH) })
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: ssr.sitemapXml() })
    },
  }
}

export default defineConfig(({ isSsrBuild }) => ({
  // exceljs（動的 import で必要時のみ読み込む）が約940KBあるため警告の閾値を上げる
  build: { chunkSizeWarningLimit: 1100 },
  // 事前生成用の SSR ビルドでは依存もすべて同梱する（CommonJS のパッケージを Node から直接読み込まないため）
  ssr: { noExternal: true },
  plugins: [
    react(),
    tailwindcss(),
    // 事前生成と PWA はクライアントビルドのときだけ
    !isSsrBuild && prerender(),
    !isSsrBuild &&
      VitePWA({
        registerType: 'autoUpdate',
        // 登録は src/main.tsx の registerSW()（更新を検知したら自動リロード）で行う
        injectRegister: false,
        includeAssets: ['favicon.svg', 'robots.txt'],
        manifest: {
          name: 'みんなのミニツール集',
          short_name: 'ミニツール集',
          description: 'ブラウザだけで使える便利ツール集。インストール不要・データ送信なし。',
          lang: 'ja',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: '#f8fafc',
          theme_color: '#0d9488',
          icons: [
            { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
            { src: '/icons/icon-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,txt,webmanifest}'],
          // 404.html はナビゲーションで直接返すことがないのでプリキャッシュしない
          globIgnores: ['404.html'],
          // exceljs（約1MB）もオフラインで使えるよう、プリキャッシュの上限を広げる
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          // 新しいSWは待機せず即有効化し、開いているページも即座に制御下に置く。古いプリキャッシュは削除
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          // 事前生成した各ページ（/tools/x → tools/x.html）はプリキャッシュから返す。
          // 共有URLのクエリ（?a=1 など）が付いていても同じHTMLを使う
          ignoreURLParametersMatching: [/.*/],
          // プリキャッシュにないURL（存在しないページ）はアプリ本体が 404 画面を描画する
          navigateFallback: '/index.html',
          // sitemap.xml / robots.txt / ads.txt は SPA の index.html に置き換えずにそのまま返す
          navigateFallbackDenylist: [/^\/sitemap\.xml$/, /^\/robots\.txt$/, /^\/ads\.txt$/],
        },
      }),
  ],
}))
