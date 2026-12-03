import { useEffect, useRef } from 'react'
import { site } from '../config/site'

declare global {
  interface Window {
    adsbygoogle?: unknown[]
  }
}

interface AdSlotProps {
  /** AdSense 管理画面で発行した広告ユニットID（data-ad-slot） */
  slot?: string
  /** data-ad-format。通常は 'auto' */
  format?: 'auto' | 'fluid' | 'rectangle' | 'horizontal' | 'vertical'
  /** 開発時プレースホルダーの最小高さ(px) */
  minHeight?: number
  className?: string
  /** プレースホルダーに表示する名前（どこの枠か分かるように） */
  label?: string
}

/** AdSense の広告ユニットIDは数字のみ。'home-bottom' のような仮の名前は未設定として扱う */
const isAdUnitId = (slot?: string): slot is string => Boolean(slot && /^\d+$/.test(slot))

/**
 * 広告枠。
 * - 本番かつ site.adsenseClient と広告ユニットID（数字）が設定済み：AdSense の <ins class="adsbygoogle"> を出力
 * - 本番で未設定：何も描画しない（高さ0。訪問者にプレースホルダーを見せない）
 * - 開発時：どこの枠か分かるよう薄いグレーの点線枠を表示
 * 広告ユニットを作成したら、各ページの slot に数字のIDを渡せば表示される。
 */
export default function AdSlot({ slot, format = 'auto', minHeight = 100, className = '', label = '広告' }: AdSlotProps) {
  const pushed = useRef(false)
  const enabled = import.meta.env.PROD && Boolean(site.adsenseClient) && isAdUnitId(slot)

  useEffect(() => {
    if (!enabled || pushed.current) return
    pushed.current = true
    try {
      ;(window.adsbygoogle = window.adsbygoogle || []).push({})
    } catch {
      /* AdSense スクリプト未読込など。無視する */
    }
  }, [enabled])

  if (!enabled) {
    if (!import.meta.env.DEV) return null
    return (
      <div
        className={`flex items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-100 text-xs text-slate-400 ${className}`}
        style={{ minHeight }}
        aria-hidden="true"
      >
        {label}（AdSlot{slot ? `: ${slot}` : ''}）
      </div>
    )
  }

  return (
    <div className={className}>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={site.adsenseClient}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </div>
  )
}
