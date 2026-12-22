import { Link } from 'react-router-dom'
import type { Guide } from '../data/guides'
import { formatDateJa } from './PageDates'

export default function GuideCard({ guide }: { guide: Guide }) {
  const date = guide.updatedAt ?? guide.publishedAt
  return (
    <Link
      to={guide.path}
      className="group flex gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-400 hover:shadow-md active:scale-[0.99]"
    >
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-3xl">
        <span aria-hidden="true">{guide.icon}</span>
      </div>
      <div className="min-w-0">
        <span className="mb-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
          読み物・{guide.updatedAt ? '更新' : '公開'} {formatDateJa(date)}
        </span>
        <h3 className="font-bold leading-snug text-slate-800 group-hover:text-teal-700">{guide.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-slate-500">{guide.description}</p>
      </div>
    </Link>
  )
}
