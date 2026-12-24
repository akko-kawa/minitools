import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AdSlot from '../../components/AdSlot'
import ToolCard from '../../components/ToolCard'
import { tools } from '../../data/tools'
import { usePageMeta } from '../../hooks/usePageMeta'
import { copyText } from '../../lib/exportSvgPng'
import CityCard from './CityCard'
import Guide from './Guide'
import ToolDates from '../../components/ToolDates'
import ToolSupplement from '../../components/ToolSupplement'
import ToolScreenshots from '../../components/ToolScreenshots'
import { WEEK_JA, fullLabel, hm, isDaytime, utcLabel, offsetMinutes, ymd, zonedParts, zonedToUtc } from './tz'
import { CITIES, DEFAULT_IDS, HOME, HOME_ID, MAX_CITIES, REGIONS, cityById, searchCities, type City } from './zones'

const TITLE = '世界時計・時差計算ツール'
const STORAGE_KEY = 'minitools:world-clock:v1'
const RELATED = ['business-days', 'timetable']

interface At {
  date: string
  time: string
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^\d{2}:\d{2}$/

function loadIds(): string[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null') as unknown
    if (Array.isArray(raw)) {
      const ids = [...new Set(raw.filter((x): x is string => typeof x === 'string'))].filter((id) => id !== HOME_ID && cityById(id))
      return ids.slice(0, MAX_CITIES)
    }
  } catch {
    /* 保存データが無い・使えない場合は初期セット */
  }
  return DEFAULT_IDS
}

const input =
  'h-11 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100'
const label = 'mb-1 block text-sm font-medium text-slate-600'
const pad = (n: number) => String(n).padStart(2, '0')

export default function WorldClockPage() {
  usePageMeta({
    title: `${TITLE}｜主要都市の現在時刻と日時変換`,
    description:
      '登録不要で使える無料の世界時計・時差計算ツール。日本時間とニューヨーク・ロンドン・ヨーロッパ・アジアなど主要都市の現在時刻や指定日時の時差を瞬時に変換・コピーできます。',
  })

  const [searchParams, setSearchParams] = useSearchParams()
  const [ids, setIds] = useState<string[]>(() => {
    const list = typeof window === 'undefined' ? DEFAULT_IDS : loadIds()
    // 共有URLの基準都市が一覧に無ければ追加する
    const b = searchParams.get('base')
    return b && b !== HOME_ID && cityById(b) && !list.includes(b) ? [...list, b].slice(0, MAX_CITIES) : list
  })
  const [base, setBase] = useState<string>(() => {
    const b = searchParams.get('base')
    return b && cityById(b) ? b : HOME_ID
  })
  const [at, setAt] = useState<At | null>(() => {
    const d = searchParams.get('d') ?? ''
    const t = searchParams.get('t') ?? ''
    return DATE_RE.test(d) && TIME_RE.test(t) ? { date: d, time: t } : null
  })
  // 事前生成（Node）では現在時刻を出さない
  const [now, setNow] = useState<number | null>(() => (typeof window === 'undefined' ? null : Date.now()))
  const [query, setQuery] = useState('')
  const [toast, setToast] = useState('')
  const [saved, setSaved] = useState<boolean | null>(null)

  const cities = useMemo(() => ids.map(cityById).filter((c): c is City => c !== null), [ids])
  const baseCity = (base === HOME_ID ? HOME : cities.find((c) => c.id === base)) ?? HOME
  const live = at === null

  // リアルタイム表示中は1秒ごとに更新（秒の切り替わりに合わせる）
  useEffect(() => {
    if (!live) return
    let id = 0
    const tick = () => {
      setNow(Date.now())
      id = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5)
    }
    tick()
    return () => window.clearTimeout(id)
  }, [live])

  // 都市リストは端末内（localStorage）に保存
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids))
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }, [ids])

  // 基準都市・指定日時は URL に反映（共有用）
  useEffect(() => {
    const id = window.setTimeout(() => {
      const p = new URLSearchParams()
      if (baseCity.id !== HOME_ID) p.set('base', baseCity.id)
      if (at) {
        p.set('d', at.date)
        p.set('t', at.time)
      }
      setSearchParams(p, { replace: true })
    }, 400)
    return () => window.clearTimeout(id)
  }, [baseCity.id, at, setSearchParams])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(''), 2200)
    return () => window.clearTimeout(id)
  }, [toast])

  // 表示する瞬間
  const ms = useMemo(() => {
    if (!at) return now
    const [y, mo, d] = at.date.split('-').map(Number)
    const [h, mi] = at.time.split(':').map(Number)
    return zonedToUtc(y, mo, d, h, mi, baseCity.tz)
  }, [at, now, baseCity.tz])

  const baseParts = ms === null ? null : zonedParts(ms, baseCity.tz)
  // サマータイム切替で存在しない時刻を指定したとき
  const shifted = at && baseParts && (ymd(baseParts) !== at.date || hm(baseParts) !== at.time) ? hm(baseParts) : null
  const home = ms === null ? null : zonedParts(ms, HOME.tz)

  /** 入力欄の値（リアルタイム中は基準都市の現在時刻） */
  const shown: At = at ?? (baseParts ? { date: ymd(baseParts), time: hm(baseParts) } : { date: '', time: '' })

  const edit = (patch: Partial<At>) => {
    const next = { ...shown, ...patch }
    if (DATE_RE.test(next.date) && TIME_RE.test(next.time)) setAt(next)
  }
  const shift = (minutes: number) => {
    if (ms === null) return
    const p = zonedParts(ms + minutes * 60000, baseCity.tz)
    setAt({ date: ymd(p), time: hm(p) })
  }

  const addCity = (id: string) => {
    if (!id || ids.includes(id) || id === HOME_ID) return
    if (ids.length >= MAX_CITIES) {
      setToast(`都市は最大${MAX_CITIES}件までです`)
      return
    }
    setIds((prev) => [...prev, id])
    setQuery('')
    setToast(`${cityById(id)?.name ?? ''}を追加しました`)
  }
  const removeCity = (id: string) => {
    setIds((prev) => prev.filter((x) => x !== id))
    if (base === id) setBase(HOME_ID)
  }
  const resetCities = () => {
    if (!window.confirm('都市の一覧を初期セット（6都市）に戻しますか？')) return
    setIds(DEFAULT_IDS)
    setBase(HOME_ID)
  }

  const handleCopy = async () => {
    if (ms === null) return
    const name = (c: City) => (c.id === HOME_ID ? '日本' : c.name)
    const order = [baseCity, ...[HOME, ...cities].filter((c) => c.id !== baseCity.id)]
    const text = order.map((c, i) => `${i ? '＝ ' : ''}${name(c)} ${fullLabel(zonedParts(ms, c.tz))}`).join('\n')
    setToast((await copyText(text)) ? '結果をコピーしました' : 'コピーできませんでした')
  }

  const exclude = useMemo(() => new Set([HOME_ID, ...ids]), [ids])
  const results = useMemo(() => searchCities(query, exclude), [query, exclude])
  const related = tools.filter((x) => RELATED.includes(x.id))
  const homeDay = home ? isDaytime(home) : true

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold leading-tight">{TITLE}</h1>
        <ToolDates toolId="world-clock" />
        <p className="mt-2 text-sm text-slate-500">
          日本と世界の主要都市の現在時刻・時差をひと目で確認。日時を指定すれば「日本の◯時は現地の何時？」もすぐに変換できます。サマータイム（夏時間）も自動で反映されます。
        </p>
      </header>

      {/* 日本時間 */}
      <section aria-label="日本の時刻" className="rounded-2xl bg-teal-700 p-4 text-white shadow-md sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-medium text-teal-100">
            <span className="mr-1" aria-hidden="true">
              {homeDay ? '☀️' : '🌙'}
            </span>
            日本（東京）・{utcLabel(ms === null ? 540 : offsetMinutes(ms, HOME.tz))}
          </div>
          {live ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-800/60 px-3 py-1 text-xs font-bold">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" aria-hidden="true" />
              リアルタイム表示中
            </span>
          ) : (
            <span className="rounded-full bg-amber-300 px-3 py-1 text-xs font-bold text-amber-950">指定日時で表示中</span>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
          <span className="text-5xl font-bold tabular-nums tracking-tight sm:text-6xl">
            {home ? `${pad(home.h)}:${pad(home.mi)}` : '--:--'}
            {live && home && <span className="ml-1 text-2xl font-medium text-teal-100">:{pad(home.s)}</span>}
          </span>
          <span className="text-lg font-medium tabular-nums text-teal-50">{home ? `${home.y}年${home.mo}月${home.d}日(${WEEK_JA[home.wd]})` : ''}</span>
        </div>
      </section>

      {/* 日時指定・変換 */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-bold text-slate-700">日時を指定して変換（もし◯◯で△時だったら？）</h2>
        <div className="grid gap-3 sm:grid-cols-[1.2fr_1fr_0.8fr]">
          <label className="block">
            <span className={label}>基準の都市</span>
            <select value={baseCity.id} onChange={(e) => setBase(e.target.value)} className={input}>
              {[HOME, ...cities].map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id === HOME_ID ? '日本（東京）' : `${c.name}（${c.country}）`}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={label}>日付</span>
            <input type="date" value={shown.date} onChange={(e) => edit({ date: e.target.value })} className={`${input} px-2`} />
          </label>
          <label className="block">
            <span className={label}>時刻</span>
            <input type="time" value={shown.time} onChange={(e) => edit({ time: e.target.value })} className={`${input} px-2`} />
          </label>
        </div>
        {shifted && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            ⚠️ {at?.time} は{baseCity.name}のサマータイム切替で存在しない時刻のため、{shifted} として計算しています。
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {[
            [-60, '−1時間'],
            [-30, '−30分'],
            [30, '+30分'],
            [60, '+1時間'],
          ].map(([m, l]) => (
            <button
              key={l}
              type="button"
              onClick={() => shift(m as number)}
              className="min-h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:border-teal-400"
            >
              {l}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAt(null)}
            disabled={live}
            className="min-h-11 rounded-lg border border-teal-600 bg-white px-3 text-sm font-bold text-teal-700 hover:bg-teal-50 disabled:opacity-40"
          >
            🔄 現在時刻に戻す
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={handleCopy}
            disabled={ms === null}
            className="min-h-11 rounded-xl bg-teal-600 px-5 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-40"
          >
            📋 結果をコピー
          </button>
          <span className="text-xs text-slate-500">
            例：{baseParts ? `${baseCity.id === HOME_ID ? '日本' : baseCity.name} ${fullLabel(baseParts)} ＝ …` : '日本 2026/12/15(火) 10:00 ＝ ニューヨーク …'}（LINE・メールに貼り付けできます）
          </span>
        </div>
      </section>

      {/* 都市一覧 */}
      <section aria-label="世界の都市の時刻" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-800">世界の時刻（{cities.length}都市）</h2>
          <span className="text-xs text-slate-500">☀️ 6:00〜18:00 ／ 🌙 夜間</span>
        </div>
        {cities.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cities.map((c) => (
              <CityCard key={c.id} city={c} ms={ms} seconds={live} isBase={!live && c.id === baseCity.id} onRemove={removeCity} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-6 text-center text-sm text-slate-400">都市がありません。下の「都市を追加」から選んでください。</p>
        )}
      </section>

      {/* 都市の追加 */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-bold text-slate-700">都市を追加</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={label}>一覧から選ぶ</span>
            <select value="" onChange={(e) => addCity(e.target.value)} className={input} disabled={ids.length >= MAX_CITIES}>
              <option value="">都市を選択…</option>
              {REGIONS.map((r) => {
                const list = CITIES.filter((c) => c.region === r && !exclude.has(c.id))
                return list.length ? (
                  <optgroup key={r} label={r}>
                    {list.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}（{c.country}）
                      </option>
                    ))}
                  </optgroup>
                ) : null
              })}
            </select>
          </label>
          <label className="block">
            <span className={label}>検索（都市名・国名・英語名）</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="例：ドイツ、hawaii、Dublin"
              className={input}
              disabled={ids.length >= MAX_CITIES}
            />
          </label>
        </div>
        {query.trim() && (
          <div className="flex flex-wrap gap-2">
            {results.length ? (
              results.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => addCity(c.id)}
                  className="min-h-11 rounded-lg border border-teal-200 bg-teal-50/50 px-3 text-left text-sm font-medium text-teal-800 hover:bg-teal-50"
                >
                  ＋ {c.name}
                  <span className="ml-1 text-xs font-normal text-slate-500">（{c.country}）</span>
                </button>
              ))
            ) : (
              <p className="text-sm text-slate-500">見つかりませんでした。英語の都市名（例：Dublin）でも探せます。</p>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>
            選んだ都市はこの端末のブラウザ（localStorage）に保存され、次回も表示されます。サーバーへは送信しません。
            {saved === false && <b className="text-rose-700">（このブラウザでは保存できない設定です）</b>}
          </span>
          <button type="button" onClick={resetCities} className="min-h-11 rounded-lg px-2 text-slate-500 underline hover:text-slate-700">
            初期セットに戻す
          </button>
        </div>
      </section>

      <AdSlot slot="world-clock-bottom" label="広告（ツール下部）" />

      <ToolScreenshots toolId="world-clock" />

      <section className="space-y-3" aria-label="関連ツール">
        <h2 className="text-lg font-bold text-slate-800">あわせて使える関連ツール</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {related.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      </section>

      <ToolSupplement toolId="world-clock" />

      <Guide />

      {toast && (
        <div role="status" className="fixed left-1/2 top-20 z-40 max-w-[90vw] -translate-x-1/2 rounded-full bg-slate-800 px-5 py-2.5 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  )
}
