import { useEffect } from 'react'
import { site } from '../config/site'

interface PageMeta {
  /** ページ固有のタイトル。サイト名は自動で付与される。省略時はサイト名のみ */
  title?: string
  /** meta description */
  description?: string
}

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

/**
 * ページごとに <title> と <meta name="description"> (＋OGP) を書き換えるフック。
 * @example usePageMeta({ title: '収容人数シミュレーター', description: '…' })
 */
export function usePageMeta({ title, description }: PageMeta) {
  useEffect(() => {
    const fullTitle = title ? `${title} | ${site.name}` : site.name
    document.title = fullTitle
    setMeta('property', 'og:title', fullTitle)
    if (description) {
      setMeta('name', 'description', description)
      setMeta('property', 'og:description', description)
    }
  }, [title, description])
}
