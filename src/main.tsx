import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { findRoute } from './data/routes'
import './index.css'
import { registerSW } from 'virtual:pwa-register'

// 新しい版のデプロイ後、ページを開いた直後に更新を検出 → 新しいSWが有効化されたら1回だけ自動リロードして切り替える
registerSW({ immediate: true })

// HTML にはビルド時に事前生成した本文が入っている（クローラー向け）。
// ハイドレーションはせず createRoot で描き直すが、表示中ページのコードを先に読み込んでおき
// 「読み込み中…」を挟まずに差し替える（読み込みに失敗しても通常どおり描画する）
const preload = findRoute(location.pathname)?.component.preload?.() ?? Promise.resolve()
preload
  .catch(() => {})
  .then(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })
