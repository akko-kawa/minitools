/**
 * SVG要素をPNG画像にしてダウンロードする汎用ユーティリティ（他ツールでも再利用可）。
 * SVG内のスタイルは属性で指定しておくこと（Tailwindのクラスは画像化されない）。
 */
export async function downloadSvgAsPng(
  svg: SVGSVGElement,
  filename: string,
  opts: { headerLines?: string[]; maxSide?: number; background?: string } = {},
): Promise<void> {
  const { headerLines = [], maxSide = 2400, background = '#ffffff' } = opts
  const vb = svg.viewBox.baseVal
  const scale = maxSide / Math.max(vb.width, vb.height)
  const imgW = Math.round(vb.width * scale)
  const imgH = Math.round(vb.height * scale)

  const clone = svg.cloneNode(true) as SVGSVGElement
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  clone.setAttribute('width', String(imgW))
  clone.setAttribute('height', String(imgH))
  clone.removeAttribute('style')
  const xml = new XMLSerializer().serializeToString(clone)
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }))

  try {
    const img = new Image()
    img.decoding = 'async'
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('SVGの読み込みに失敗しました'))
      img.src = url
    })

    const outW = Math.max(imgW, 1200)
    const fontPx = Math.round(outW * 0.018)
    const lineH = Math.round(fontPx * 1.6)
    const headerH = headerLines.length ? lineH * headerLines.length + fontPx * 1.5 : 0
    const canvas = document.createElement('canvas')
    canvas.width = outW
    canvas.height = imgH + headerH
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvasが利用できません')

    ctx.fillStyle = background
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    if (headerLines.length) {
      ctx.fillStyle = '#1e293b'
      ctx.textBaseline = 'top'
      headerLines.forEach((line, i) => {
        ctx.font = `${i === 0 ? 'bold ' : ''}${i === 0 ? Math.round(fontPx * 1.2) : fontPx}px "Hiragino Sans","Noto Sans JP","Yu Gothic",Meiryo,sans-serif`
        ctx.fillText(line, fontPx, fontPx * 0.8 + i * lineH)
      })
    }
    ctx.drawImage(img, (outW - imgW) / 2, headerH, imgW, imgH)

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('PNGの生成に失敗しました')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** クリップボードへコピー（非対応環境はフォールバック） */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}
