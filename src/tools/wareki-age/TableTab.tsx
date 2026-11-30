import { useMemo, useState } from 'react'
import { todayISO, ymd } from '../../lib/isoDate'
import { ERAS, MIN_YEAR, etoOf, warekiYearLabels } from '../../lib/wareki'

const ERA_FILTERS = ['すべて', '令和', '平成', '昭和', '大正', '明治'] as const
const ALIASES: Record<string, string> = { 明: '明治', 大: '大正', 昭: '昭和', 平: '平成', 令: '令和', M: '明治', T: '大正', S: '昭和', H: '平成', R: '令和' }

/**
 * 検索語に一致する西暦年。null＝検索なし。
 * 「1990」→西暦、「平成2」「H2」「S60年」→和暦、「平成」→元号、「35」「35歳」→満年齢（誕生日前・後のどちらか）
 */
export function searchYears(q: string, years: number[], thisYear: number): Set<number> | null {
  const s = q.normalize('NFKC').trim().replace(/\s+/g, '').toUpperCase().replace(/年$/, '')
  if (!s) return null
  if (/^\d{4}$/.test(s)) return new Set([Number(s)])
  const m = /^(明治|大正|昭和|平成|令和|[明大昭平令]|[MTSHR])\.?(元|\d{1,2})?$/.exec(s)
  if (m) {
    const era = ALIASES[m[1]] ?? m[1]
    const label = m[2] ? `${era}${m[2] === '元' || m[2] === '1' ? '元' : Number(m[2])}年` : null
    return new Set(years.filter((y) => warekiYearLabels(y).some((l) => (label ? l.label === label : l.era.name === era))))
  }
  const a = /^(\d{1,3})(歳|才)?$/.exec(s)
  if (a) {
    const age = Number(a[1])
    return new Set(years.filter((y) => thisYear - y === age || thisYear - y - 1 === age))
  }
  return new Set()
}

export default function TableTab() {
  const thisYear = ymd(todayISO())[0]
  const [era, setEra] = useState<(typeof ERA_FILTERS)[number]>('すべて')
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<number | null>(null)

  const years = useMemo(() => Array.from({ length: thisYear - MIN_YEAR + 1 }, (_, i) => thisYear - i), [thisYear])
  const hits = useMemo(() => searchYears(q, years, thisYear), [q, years, thisYear])
  const rows = years.filter((y) => (era === 'すべて' || warekiYearLabels(y).some((l) => l.era.name === era)) && (!hits || hits.has(y)))

  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap gap-1.5">
        {ERA_FILTERS.map((e) => (
          <button
            key={e}
            type="button"
            aria-pressed={era === e}
            onClick={() => setEra(e)}
            className={`min-h-10 rounded-full border px-4 text-sm font-medium ${era === e ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white text-slate-600'}`}
          >
            {e}
          </button>
        ))}
      </div>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="検索：1990 / 平成2 / H2 / S60 / 35歳"
        className="h-11 w-full rounded-lg border border-slate-200 px-3 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
      />
      <p className="text-xs text-slate-500">
        {rows.length}件{hits && hits.size === 0 ? '（一致する年がありません）' : ''}　／　年齢は{thisYear}年中の満年齢（左：誕生日前、右：誕生日後）。行をタップするとハイライトします。
      </p>
      <div className="max-h-[70vh] overflow-auto rounded-xl border border-slate-200">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-slate-100 text-left text-xs text-slate-600">
            <tr>
              <th className="px-3 py-2">西暦</th>
              <th className="px-3 py-2">和暦</th>
              <th className="px-3 py-2 text-center">満年齢</th>
              <th className="px-3 py-2">干支</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((y) => {
              const labels = warekiYearLabels(y)
              const e = etoOf(y)
              const after = thisYear - y
              const isThis = y === thisYear
              const isSel = y === selected
              return (
                <tr
                  key={y}
                  onClick={() => setSelected(isSel ? null : y)}
                  className={`cursor-pointer border-b border-slate-100 ${isSel ? 'bg-amber-100' : isThis ? 'bg-teal-50' : 'hover:bg-slate-50'}`}
                  aria-selected={isSel}
                >
                  <td className="whitespace-nowrap px-3 py-2 font-bold tabular-nums">
                    {y}年{isThis && <span className="ml-1.5 rounded bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold text-white">今年</span>}
                  </td>
                  <td className="px-3 py-2">
                    {labels.map((l, i) => (
                      <span key={l.label} className="whitespace-nowrap">
                        {i > 0 && <span className="text-slate-400"> / </span>}
                        {l.label}
                      </span>
                    ))}
                    {labels.length > 1 && <span className="ml-1 text-[11px] text-slate-400">（改元）</span>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-center tabular-nums">
                    {after === 0 ? '0歳' : `${after - 1}歳 → ${after}歳`}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {e.shi}（{e.read}）<span className="ml-1 text-xs text-slate-400">{e.kanshi}</span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-400">
        ※ 改元のあった年（{ERAS.slice(1).map((e) => e.start.slice(0, 4)).join('・')}年）は2つの元号を併記しています。
      </p>
    </section>
  )
}
