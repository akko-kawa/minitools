import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { routes } from './data/routes'
import NotFound from './pages/NotFound'

/** ルート定義（src/data/routes.ts から自動生成）。ビルド時の事前生成（entry-server.tsx）でも共用する */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {routes.map(({ path, component: Page }) => (
          <Route key={path} path={path} element={<Page />} />
        ))}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
