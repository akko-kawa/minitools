import type { City } from './zones'
import { WEEK_JA, diffLabel, isDaytime, isDst, offsetMinutes, utcLabel, ymd, zonedParts } from './tz'

interface Props {
  city: City
  /** 表示する瞬間（UNIXミリ秒）。事前生成時は null */
  ms: number | null
  /** 秒まで表示するか（リアルタイム時） */
  seconds: boolean
  isBase: boolean
  onRemove: (id: string) => void
}

const pad = (n: number) => String(n).padStart(2, '0')

export default function CityCard({ city, ms, seconds, isBase, onRemove }: Props) {
  const p = ms === null ? null : zonedParts(ms, city.tz)
  const day = p ? isDaytime(p) : true
  const off = ms === null ? null : offsetMinutes(ms, city.tz)
  const diff = ms === null || off === null ? null : off - offsetMinutes(ms, 'Asia/Tokyo')
  const dst = ms !== null && isDst(ms, city.tz)
  const homeYmd = ms === null ? '' : ymd(zonedParts(ms, 'Asia/Tokyo'))
  const rel = p && homeYmd ? (ymd(p) < homeYmd ? '前日' : ymd(p) > homeYmd ? '翌日' : '') : ''

  const sub = day ? 'text-slate-500' : 'text-slate-300'
  return (
    <div
      className={`relative rounded-2xl border p-4 shadow-sm transition-colors ${
        day ? 'border-slate-200 bg-white text-slate-800' : 'border-slate-700 bg-slate-800 text-white'
      } ${isBase ? 'ring-2 ring-teal-500' : ''}`}
    >
      <div className="flex items-start gap-2 pr-10">
        <span className="text-2xl leading-none" role="img" aria-label={day ? '昼間' : '夜間'}>
          {day ? '☀️' : '🌙'}
        </span>
        <div className="min-w-0">
          <div className="font-bold leading-snug">
            {city.name}
            {isBase && <span className="ml-1.5 rounded-full bg-teal-600 px-2 py-0.5 align-middle text-[11px] font-bold text-white">基準</span>}
          </div>
          <div className={`truncate text-xs ${sub}`}>
            {city.country}
            {off !== null && ` ・ ${utcLabel(off)}`}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onRemove(city.id)}
        aria-label={`${city.name}を一覧から削除`}
        title="削除"
        className={`absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center rounded-full text-lg ${
          day ? 'text-slate-400 hover:bg-slate-100 hover:text-rose-600' : 'text-slate-400 hover:bg-slate-700 hover:text-rose-300'
        }`}
      >
        ×
      </button>

      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-4xl font-bold tabular-nums tracking-tight">
          {p ? `${pad(p.h)}:${pad(p.mi)}` : '--:--'}
          {seconds && p && <span className={`ml-0.5 text-lg font-medium ${sub}`}>:{pad(p.s)}</span>}
        </span>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="tabular-nums">{p ? `${p.mo}/${p.d}(${WEEK_JA[p.wd]})` : '—'}</span>
        {rel && <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${day ? 'bg-slate-100 text-slate-600' : 'bg-slate-700 text-slate-200'}`}>日本の{rel}</span>}
        {dst && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">サマータイム中</span>}
      </div>
      <div className={`mt-2 border-t pt-2 text-sm ${day ? 'border-slate-100' : 'border-slate-700'}`}>
        日本との時差：<b className="tabular-nums">{diff === null ? '—' : diffLabel(diff)}</b>
      </div>
    </div>
  )
}
