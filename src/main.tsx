import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { registerSW } from 'virtual:pwa-register'

// 新しい版のデプロイ後、ページを開いた直後に更新を検出 → 新しいSWが有効化されたら1回だけ自動リロードして切り替える
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
