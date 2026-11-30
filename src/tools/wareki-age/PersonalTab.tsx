import { useMemo, useState } from 'react'
import { formatJa, makeISO, todayISO, ymd } from '../../lib/isoDate'
import { ERAS, MIN_YEAR, ageAt, eraEnd, etoOf, eraYearText, formatWareki, isValidYMD, kazoeAt, parseDateLoose, toWareki } from '../../lib/wareki'
import { isHayaumare, resumeText, sameGradeRange, schoolTimeline, ymText, type StageId } from './school'

const sel = 'h-11 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100'
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)

interface Props {
  onToast: (msg: string) => void
  copy: (text: string) => Promise<boolean>
}

export default function PersonalTab({ onToast, copy }: Props) {
  const thisYear = ymd(todayISO())[0]
  const [mode, setMode] = useState<'western' | 'wareki'>('western')
  // ※ 生年月日は個人情報のため URL・端末に保存しない
  const [y, setY] = useState(1990)
  const [eraIdx, setEraIdx] = useState(3) // 平成
  const [eraYear, setEraYear] = useState(2)
  const [m, setM] = useState(5)
  const [d, setD] = useState(20)
  const [base, setBase] = useState(todayISO())
  const [ronin, setRonin] = useState(0)
  const [extra, setExtra] = useState<Partial<Record<StageId, number>>>({})
  const [eraView, setEraView] = useState(false)
  const [include, setInclude] = useState<Set<StageId>>(new Set(['hs', 'univ']))

  // 入力から生年月日を確定（和暦は元号の期間外ならエラー）
  const birth = useMemo((): { iso: string } | { error: string } => {
    if (mode === 'western') {
      if (!isValidYMD(y, m, d)) return { error: '存在しない日付です' }
      return { iso: makeISO(y, m, d) }
    }
    const r = parseDateLoose(`${ERAS[eraIdx].name}${eraYear}年${m}月${d}日`)
    return r.ok ? { iso: r.iso } : { error: r.error }
  }, [mode, y, eraIdx, eraYear, m, d])

  /** 西暦⇔和暦の入力切り替え（入力中の日付を引き継ぐ） */
  const switchMode = (next: 'western' | 'wareki') => {
    if (next === mode) return
    if ('iso' in birth) {
      const w = toWareki(birth.iso)
      if (next === 'wareki' && w) {
        setEraIdx(ERAS.indexOf(w.era))
        setEraYear(w.year)
      } else if (next === 'western') setY(ymd(birth.iso)[0])
    }
    setMode(next)
  }

  const eraMaxYear = (i: number) => {
    const end = eraEnd(i)
    const startY = Number(ERAS[i].start.slice(0, 4))
    return (end ? Number(end.slice(0, 4)) : thisYear) - startY + 1
  }
  const baseValid = /^\d{4}-\d{2}-\d{2}$/.test(base)
  const iso = 'iso' in birth ? birth.iso : null
  const age = iso && baseValid ? ageAt(iso, base) : null
  const timeline = iso ? schoolTimeline(iso, extra, ronin) : []
  const eto = iso ? etoOf(ymd(iso)[0]) : null
  const grade = iso ? sameGradeRange(iso) : null

  const card = (label: string, value: string, sub?: string, accent = false) => (
    <div className={`rounded-xl p-3 ${accent ? 'bg-teal-600 text-white' : 'border border-slate-200 bg-white'}`}>
      <div className={`text-xs ${accent ? 'text-teal-100' : 'text-slate-500'}`}>{label}</div>
      <div className="mt-0.5 text-lg font-bold leading-snug">{value}</div>
      {sub && <div className={`mt-0.5 text-xs ${accent ? 'text-teal-100' : 'text-slate-500'}`}>{sub}</div>}
    </div>
  )

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:self-start">
        <div>
          <p className="mb-1 text-sm font-medium text-slate-600">生年月日</p>
          <div className="mb-2 grid grid-cols-2 gap-1.5">
            {(
              [
                ['western', '西暦で入力'],
                ['wareki', '和暦で入力'],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                type="button"
                aria-pressed={mode === v}
                onClick={() => switchMode(v)}
                className={`min-h-10 rounded-lg border text-sm font-medium ${mode === v ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 text-slate-600'}`}
              >
                {l}
              </button>
            ))}
          </div>
          {mode === 'western' ? (
            <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-1.5">
              <select aria-label="年" value={y} onChange={(e) => setY(Number(e.target.value))} className={sel}>
                {range(MIN_YEAR, thisYear)
                  .reverse()
                  .map((v) => (
                    <option key={v} value={v}>
                      {v}年
                    </option>
                  ))}
              </select>
              <select aria-label="月" value={m} onChange={(e) => setM(Number(e.target.value))} className={sel}>
                {range(1, 12).map((v) => (
                  <option key={v} value={v}>
                    {v}月
                  </option>
                ))}
              </select>
              <select aria-label="日" value={d} onChange={(e) => setD(Number(e.target.value))} className={sel}>
                {range(1, 31).map((v) => (
                  <option key={v} value={v}>
                    {v}日
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-2">
              <select
                aria-label="元号"
                value={eraIdx}
                onChange={(e) => {
                  const i = Number(e.target.value)
                  setEraIdx(i)
                  setEraYear((n) => Math.min(n, eraMaxYear(i)))
                }}
                className={sel}
              >
                {ERAS.map((e, i) => (
                  <option key={e.name} value={i}>
                    {e.name}
                  </option>
                ))}
              </select>
              <select aria-label="年" value={eraYear} onChange={(e) => setEraYear(Number(e.target.value))} className={sel}>
                {range(1, eraMaxYear(eraIdx)).map((v) => (
                  <option key={v} value={v}>
                    {eraYearText(v)}年
                  </option>
                ))}
              </select>
              <select aria-label="月" value={m} onChange={(e) => setM(Number(e.target.value))} className={sel}>
                {range(1, 12).map((v) => (
                  <option key={v} value={v}>
                    {v}月
                  </option>
                ))}
              </select>
              <select aria-label="日" value={d} onChange={(e) => setD(Number(e.target.value))} className={sel}>
                {range(1, 31).map((v) => (
                  <option key={v} value={v}>
                    {v}日
                  </option>
                ))}
              </select>
            </div>
          )}
          {'error' in birth && <p className="mt-1.5 text-sm text-rose-600">⚠ {birth.error}</p>}
        </div>

        <div>
          <label className="mb-1 flex items-center justify-between text-sm font-medium text-slate-600">
            基準日（この日時点の年齢）
            {base !== todayISO() && (
              <button type="button" onClick={() => setBase(todayISO())} className="text-xs font-normal text-teal-700 underline">
                今日にする
              </button>
            )}
          </label>
          <input type="date" value={base} onChange={(e) => setBase(e.target.value)} className={`${sel} w-full px-3`} />
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {[thisYear, thisYear + 1].map((yy) => (
              <button key={yy} type="button" onClick={() => setBase(makeISO(yy, 4, 1))} className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:border-teal-400">
                {yy}年4月1日
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="min-w-0 space-y-4">
        {iso && (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {card('満年齢', age === null ? '—' : `${age}歳`, baseValid ? `${formatJa(base)} 時点` : '基準日を入力', true)}
              {card('西暦', formatJa(iso, true))}
              {card('和暦', formatWareki(iso), formatWareki(iso, 'short'))}
              {card('数え年', baseValid ? `${kazoeAt(iso, base)}歳` : '—', '生まれた年を1歳として元日ごとに加算')}
              {eto && card('干支', `${eto.shi}（${eto.read}）年`, `十干十二支：${eto.kanshi}`)}
              {card(
                '早生まれ',
                isHayaumare(iso) ? 'はい' : 'いいえ',
                grade ? `同学年：${formatJa(grade[0])}〜${formatJa(grade[1])}生まれ` : undefined,
              )}
            </div>

            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-slate-800">入学・卒業年度</h2>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                  {[false, true].map((v) => (
                    <button
                      key={String(v)}
                      type="button"
                      aria-pressed={eraView === v}
                      onClick={() => setEraView(v)}
                      className={`rounded-md px-3 py-1.5 text-sm font-medium ${eraView === v ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}`}
                    >
                      {v ? '和暦' : '西暦'}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                高校卒業後の浪人
                <select value={ronin} onChange={(e) => setRonin(Number(e.target.value))} className="h-9 rounded-lg border border-slate-200 px-2">
                  {range(0, 5).map((v) => (
                    <option key={v} value={v}>
                      {v === 0 ? 'なし' : `${v}年`}
                    </option>
                  ))}
                </select>
                <span className="text-xs text-slate-400">（短大・大学の入学に反映）</span>
              </label>
              <div className="-mx-1 overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-100 text-left text-xs text-slate-600">
                      <th className="w-10 px-1 py-2 text-center" title="履歴書テキストに含める">
                        学歴
                      </th>
                      <th className="px-2 py-2">学校</th>
                      <th className="px-2 py-2">入学 / 卒業</th>
                      <th className="px-1 py-2">留年・休学</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timeline.map((r) => (
                      <tr key={r.stage.id} className="border-b border-slate-100">
                        <td className="px-1 py-1.5 text-center">
                          <input
                            type="checkbox"
                            checked={include.has(r.stage.id)}
                            onChange={(e) => {
                              const next = new Set(include)
                              if (e.target.checked) next.add(r.stage.id)
                              else next.delete(r.stage.id)
                              setInclude(next)
                            }}
                            className="h-4 w-4 accent-teal-600"
                            aria-label={`${r.stage.label}を学歴に含める`}
                          />
                        </td>
                        <td className="px-2 py-1.5 font-medium leading-snug">{r.stage.label}</td>
                        <td className="whitespace-nowrap px-2 py-1.5 leading-snug tabular-nums">
                          <span className="block">{ymText(r.entryYear, 4, eraView)} 入学</span>
                          <span className="block font-semibold text-teal-800">
                            {ymText(r.gradYear, 3, eraView)} {r.stage.finish}
                          </span>
                        </td>
                        <td className="px-1 py-1.5">
                          <select
                            value={extra[r.stage.id] ?? 0}
                            onChange={(e) => setExtra({ ...extra, [r.stage.id]: Number(e.target.value) })}
                            className="h-8 rounded-md border border-slate-200 px-1 text-sm"
                            aria-label={`${r.stage.label}の留年・休学年数`}
                          >
                            {range(0, 5).map((v) => (
                              <option key={v} value={v}>
                                {v === 0 ? '0年' : `+${v}年`}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-400">
                ※ 4月入学・3月卒業の標準的な場合の目安です。短大・専門と大学は、どちらも高校卒業後の進学として計算しています。留年・休学を設定すると、それ以降の学校もずれます。
              </p>
              <button
                type="button"
                disabled={include.size === 0}
                onClick={async () => onToast((await copy(resumeText(timeline, include, eraView))) ? '学歴をコピーしました' : 'コピーできませんでした')}
                className="min-h-11 w-full rounded-xl bg-teal-600 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-40"
              >
                学歴をテキストコピー（{eraView ? '和暦' : '西暦'}・チェックした学校）
              </button>
            </section>
          </>
        )}
      </div>
    </div>
  )
}
