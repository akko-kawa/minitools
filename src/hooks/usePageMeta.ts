import { createContext, useContext, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { site } from '../config/site'

/** 事前生成時に usePageMeta の値を受け取る入れ物（src/entry-server.tsx が用意。ブラウザでは null） */
export interface CollectedMeta {
  title?: string
  description?: string
  canonical?: string | null
  noindex?: boolean
}
export const PageMetaCollector = createContext<CollectedMeta | null>(null)

interface PageMeta {
  /** ページ固有のタイトル。サイト名は自動で付与される。省略時はサイト名のみ */
  title?: string
  /** meta description */
  description?: string
  /** false にすると canonical / og:url を出さない（404ページ用）。既定 true */
  canonical?: boolean
  /** true にすると <meta name="robots" content="noindex"> を付ける（404ページ用）。既定 false */
  noindex?: boolean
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

function removeMeta(attr: 'name' | 'property', key: string) {
  document.head.querySelector(`meta[${attr}="${key}"]`)?.remove()
}

function setCanonical(href: string | null) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (href === null) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

/**
 * 正規URLを組み立てる。site.url を基点に、クエリ・ハッシュは含めない。
 * 末尾スラッシュはトップ（'/'）以外では取り除く。site.url 未設定なら null。
 */
export function canonicalUrl(pathname: string): string | null {
  if (!site.url) return null
  const base = site.url.replace(/\/+$/, '')
  const path = pathname === '/' ? '/' : pathname.replace(/\/+$/, '') || '/'
  return base + path
}

/**
 * ページごとに <title> と <meta name="description"> (＋OGP)、
 * <link rel="canonical"> / og:url を書き換えるフック。
 * @example usePageMeta({ title: '収容人数シミュレーター', description: '…' })
 */
export function usePageMeta({ title, description, canonical = true, noindex = false }: PageMeta) {
  const { pathname } = useLocation()

  // ビルド時の事前生成では useEffect が動かないので、描画中に値を書き留める
  const collector = useContext(PageMetaCollector)
  if (collector) {
    collector.title = title ? `${title} | ${site.name}` : site.name
    collector.description = description
    collector.canonical = canonical ? canonicalUrl(pathname) : null
    collector.noindex = noindex
  }

  useEffect(() => {
    const fullTitle = title ? `${title} | ${site.name}` : site.name
    document.title = fullTitle
    setMeta('property', 'og:title', fullTitle)
    if (description) {
      setMeta('name', 'description', description)
      setMeta('property', 'og:description', description)
    }
  }, [title, description])

  useEffect(() => {
    const url = canonical ? canonicalUrl(pathname) : null
    setCanonical(url)
    if (url) setMeta('property', 'og:url', url)
    else removeMeta('property', 'og:url')
  }, [pathname, canonical])

  useEffect(() => {
    if (noindex) setMeta('name', 'robots', 'noindex')
    else removeMeta('name', 'robots')
  }, [noindex])
}
