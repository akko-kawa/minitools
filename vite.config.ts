import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { site } from './src/config/site'

/**
 * JavaScript を実行しないクローラー向けに、最初の HTML に canonical / og:url を入れる。
 * public/sitemap.xml の各URLについて、ビルド後の index.html を複製して書き込む
 * （/ → index.html、/tools/x → tools/x.html。Cloudflare Pages は /tools/x で tools/x.html を返す）。
 * sitemap にないURLは SPA フォールバックで index.html（canonical はトップ）が返るが、
 * JS 実行後は usePageMeta が 404 画面で canonical を外し noindex を付ける。
 */
function staticCanonical(): Plugin {
  return {
    name: 'static-canonical',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const entry = bundle['index.html']
      if (!site.url || !entry || entry.type !== 'asset') return
      const base = site.url.replace(/\/+$/, '')
      const html = String(entry.source)
      const sitemap = readFileSync('public/sitemap.xml', 'utf-8')
      const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
      for (const path of paths) {
        const url = base + (path === '/' ? '/' : path.replace(/\/+$/, ''))
        const tags = `  <link rel="canonical" href="${url}" />\n    <meta property="og:url" content="${url}" />\n  </head>`
        const out = html.replace('</head>', tags)
        if (path === '/') entry.source = out
        else this.emitFile({ type: 'asset', fileName: `${path.replace(/^\/+|\/+$/g, '')}.html`, source: out })
      }
    },
  }
}

export default defineConfig({
  // exceljs（動的 import で必要時のみ読み込む）が約940KBあるため警告の閾値を上げる
  build: { chunkSizeWarningLimit: 1100 },
  plugins: [
    react(),
    tailwindcss(),
    staticCanonical(),
    VitePWA({
      registerType: 'autoUpdate',
      // 登録は src/main.tsx の registerSW()（更新を検知したら自動リロード）で行う
      injectRegister: false,
      includeAssets: ['favicon.svg', 'robots.txt', 'sitemap.xml'],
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
        // exceljs（約1MB）もオフラインで使えるよう、プリキャッシュの上限を広げる
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // 新しいSWは待機せず即有効化し、開いているページも即座に制御下に置く。古いプリキャッシュは削除
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        // sitemap.xml / robots.txt / ads.txt は SPA の index.html に置き換えずにそのまま返す
        navigateFallbackDenylist: [/^\/sitemap\.xml$/, /^\/robots\.txt$/, /^\/ads\.txt$/],
      },
    }),
  ],
})
