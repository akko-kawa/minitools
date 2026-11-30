import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { tools } from './data/tools'
import Home from './pages/Home'
import Privacy from './pages/Privacy'
import About from './pages/About'
import NotFound from './pages/NotFound'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          {tools.map(({ id, path, component: ToolComponent }) => (
            <Route key={id} path={path} element={<ToolComponent />} />
          ))}
          <Route path="privacy" element={<Privacy />} />
          <Route path="about" element={<About />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
