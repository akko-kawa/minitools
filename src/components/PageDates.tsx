/** 'YYYY-MM-DD' → '2026年12月22日' */
export function formatDateJa(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${y}年${m}月${d}日`
}

/**
 * 公開日と最終更新日の表示。更新日は実際に内容を更新したときだけ渡す
 * （公開日と同じ・未指定なら「最終更新日」は出さない）。
 */
export default function PageDates({ published, updated }: { published?: string; updated?: string }) {
  if (!published && !updated) return null
  const showUpdated = updated && updated !== published
  return (
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
      {published && (
        <span>
          公開日：<time dateTime={published}>{formatDateJa(published)}</time>
        </span>
      )}
      {showUpdated && (
        <span>
          最終更新日：<time dateTime={updated}>{formatDateJa(updated)}</time>
        </span>
      )}
    </p>
  )
}
