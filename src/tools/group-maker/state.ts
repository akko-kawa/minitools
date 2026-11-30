import type { Naming } from './grouping'

export type SplitMode = 'count' | 'size'

/**
 * URLに保存する設定。※名簿・ペアは個人情報のため URL にも端末にも保存しない。
 */
export interface GroupSettings {
  title: string
  mode: SplitMode
  /** 班の数（入力途中を許すため文字列） */
  count: string
  /** 1班の人数 */
  size: string
  naming: Naming
  balance: boolean
}

export const DEFAULT_SETTINGS: GroupSettings = {
  title: '',
  mode: 'count',
  count: '4',
  size: '5',
  naming: 'alpha',
  balance: true,
}

export function parseSettings(sp: URLSearchParams): GroupSettings {
  const s = { ...DEFAULT_SETTINGS }
  s.title = (sp.get('t') ?? '').slice(0, 60)
  const mode = sp.get('mode')
  if (mode === 'count' || mode === 'size') s.mode = mode
  for (const k of ['count', 'size'] as const) {
    const v = sp.get(k)
    if (v && /^\d{1,3}$/.test(v)) s[k] = v
  }
  const nm = sp.get('nm')
  if (nm === 'alpha' || nm === 'num' || nm === 'group') s.naming = nm
  const bal = sp.get('bal')
  if (bal === '0' || bal === '1') s.balance = bal === '1'
  return s
}

export function toSearchParams(s: GroupSettings): URLSearchParams {
  const sp = new URLSearchParams()
  if (s.title.trim()) sp.set('t', s.title)
  sp.set('mode', s.mode)
  sp.set(s.mode, s[s.mode])
  sp.set('nm', s.naming)
  sp.set('bal', s.balance ? '1' : '0')
  return sp
}

/** 班の数を決める（1班の人数指定なら切り上げ） */
export function groupCountOf(s: GroupSettings, n: number): number {
  const v = Math.floor(Number(s.mode === 'count' ? s.count : s.size))
  if (!Number.isFinite(v) || v < 1 || n === 0) return 0
  return s.mode === 'count' ? Math.min(v, n) : Math.ceil(n / v)
}
