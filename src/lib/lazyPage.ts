import { createElement, lazy, type ComponentType } from 'react'

/** 遅延読込のページ。preload() 済みなら Suspense を経由せず即座に描画される */
export type PreloadableComponent = ComponentType & { preload: () => Promise<void> }

/**
 * React.lazy の代わり。preload() を先に呼んでおくと、初回描画で「読み込み中…」を挟まない。
 * - クライアント: main.tsx が表示中ページを preload してから描画（事前生成HTMLとの差し替えでちらつかない）
 * - ビルド時の事前生成: entry-server.tsx が preload してから renderToString する
 */
export function lazyPage(load: () => Promise<{ default: ComponentType }>): PreloadableComponent {
  let Loaded: ComponentType | null = null
  let pending: Promise<void> | null = null
  const preload = () =>
    (pending ??= load().then(
      (m) => {
        Loaded = m.default
      },
      (e) => {
        pending = null
        throw e
      },
    ))
  const Lazy = lazy(() => preload().then(() => ({ default: Loaded! })))
  const Page = () => createElement(Loaded ?? Lazy)
  return Object.assign(Page, { preload })
}
