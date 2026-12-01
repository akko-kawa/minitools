import { Link } from 'react-router-dom'
import { usePageMeta } from '../hooks/usePageMeta'

export default function NotFound() {
  usePageMeta({ title: 'ページが見つかりません', canonical: false, noindex: true })
  return (
    <div className="py-20 text-center">
      <p className="text-5xl">🔍</p>
      <h1 className="mt-4 text-xl font-bold">ページが見つかりません</h1>
      <p className="mt-2 text-sm text-slate-500">URLが間違っているか、ページが移動・削除された可能性があります。</p>
      <Link to="/" className="mt-6 inline-block rounded-full bg-teal-600 px-6 py-3 text-sm font-medium text-white">
        ツール一覧へ戻る
      </Link>
    </div>
  )
}
