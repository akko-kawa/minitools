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

/**
 * 広告枠。
 * - 開発時、または site.adsenseClient / slot 未設定時：薄いグレーの枠を表示
 * - 本番かつ設定済み：AdSense の <ins class="adsbygoogle"> を出力
 */
export default function AdSlot({ slot, format = 'auto', minHeight = 100, className = '', label = '広告' }: AdSlotProps) {
  const pushed = useRef(false)
  const enabled = import.meta.env.PROD && Boolean(site.adsenseClient) && Boolean(slot)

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
