/**
 * Excel(.xlsx) / Word(.docx) に「編集できる図形（DrawingML）」として図を出力する汎用ライブラリ。
 * 外部APIは使わず、ブラウザ内で OOXML を組み立てて zip 化する。他ツールでも再利用可能。
 *
 * 座標・サイズの単位は mm。図全体は1つのグループとして配置される
 * （Office上でグループを選択→もう一度クリックで個別の図形を編集できる）。
 */
import { strToU8, zipSync } from 'fflate'

export interface TextSpec {
  text: string
  /** フォントサイズ(pt) */
  sizePt: number
  color?: string
  bold?: boolean
  /** 縦書き（下から上へ90°回転） */
  vertical?: boolean
}

export interface RectShape {
  kind: 'rect'
  x: number
  y: number
  w: number
  h: number
  name?: string
  round?: boolean
  /** 塗り色 '#rrggbb'。null/未指定で塗りなし */
  fill?: string | null
  /** 線色。null/未指定で線なし */
  stroke?: string | null
  /** 線幅(pt) */
  strokePt?: number
  dash?: boolean
  text?: TextSpec
}

export interface LineShape {
  kind: 'line'
  x1: number
  y1: number
  x2: number
  y2: number
  name?: string
  color: string
  widthPt: number
}

export type OfficeShape = RectShape | LineShape

export interface OfficeDrawing {
  name: string
  /** 図全体の幅・高さ(mm) */
  width: number
  height: number
  shapes: OfficeShape[]
}

/** Excel のセルに書く表（1行目は太字の見出し扱い） */
export type SheetRow = (string | number)[]

const FONT = 'Yu Gothic'
const emu = (mm: number) => Math.round(mm * 36000)
const ptEmu = (pt: number) => Math.round(pt * 12700)
const hex = (c: string) => c.replace('#', '').toUpperCase()
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main'
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'

/** 図形の形状・塗り・線（xlsx/docx 共通の a: 名前空間部分） */
function spPrInner(s: OfficeShape): string {
  if (s.kind === 'line') {
    const x = Math.min(s.x1, s.x2)
    const y = Math.min(s.y1, s.y2)
    const flipH = s.x2 < s.x1 ? ' flipH="1"' : ''
    const flipV = s.y2 < s.y1 ? ' flipV="1"' : ''
    return (
      `<a:xfrm${flipH}${flipV}><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(Math.abs(s.x2 - s.x1))}" cy="${emu(Math.abs(s.y2 - s.y1))}"/></a:xfrm>` +
      `<a:prstGeom prst="line"><a:avLst/></a:prstGeom>` +
      `<a:ln w="${ptEmu(s.widthPt)}"><a:solidFill><a:srgbClr val="${hex(s.color)}"/></a:solidFill></a:ln>`
    )
  }
  const geom = s.round
    ? `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 18000"/></a:avLst></a:prstGeom>`
    : `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>`
  const fill = s.fill ? `<a:solidFill><a:srgbClr val="${hex(s.fill)}"/></a:solidFill>` : '<a:noFill/>'
  const ln = s.stroke
    ? `<a:ln w="${ptEmu(s.strokePt ?? 0.75)}"><a:solidFill><a:srgbClr val="${hex(s.stroke)}"/></a:solidFill>${s.dash ? '<a:prstDash val="dash"/>' : ''}</a:ln>`
    : '<a:ln><a:noFill/></a:ln>'
  return (
    `<a:xfrm><a:off x="${emu(s.x)}" y="${emu(s.y)}"/><a:ext cx="${emu(s.w)}" cy="${emu(s.h)}"/></a:xfrm>` +
    geom +
    fill +
    ln
  )
}

const bodyPrAttrs = (t?: TextSpec) =>
  `rot="0" vert="${t?.vertical ? 'vert270' : 'horz'}" wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr" anchorCtr="0" rtlCol="0"`

const groupXfrm = (d: OfficeDrawing) =>
  `<a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu(d.width)}" cy="${emu(d.height)}"/><a:chOff x="0" y="0"/><a:chExt cx="${emu(d.width)}" cy="${emu(d.height)}"/></a:xfrm>`

const shapeName = (s: OfficeShape, i: number) => esc(s.name ?? `${s.kind === 'line' ? '線' : '図形'} ${i + 1}`)

// ───────────────────────── Excel (.xlsx) ─────────────────────────

function xlsxShape(s: OfficeShape, id: number, i: number): string {
  const isText = s.kind === 'rect' && s.text && !s.fill && !s.stroke
  let tx = ''
  if (s.kind === 'rect' && s.text) {
    const t = s.text
    tx =
      `<xdr:txBody><a:bodyPr ${bodyPrAttrs(t)}><a:noAutofit/></a:bodyPr><a:lstStyle/>` +
      `<a:p><a:pPr algn="ctr"/><a:r><a:rPr lang="ja-JP" altLang="en-US" sz="${Math.round(t.sizePt * 100)}"${t.bold ? ' b="1"' : ''}>` +
      `<a:solidFill><a:srgbClr val="${hex(t.color ?? '#000000')}"/></a:solidFill><a:latin typeface="${FONT}"/><a:ea typeface="${FONT}"/></a:rPr>` +
      `<a:t>${esc(t.text)}</a:t></a:r></a:p></xdr:txBody>`
  }
  return (
    `<xdr:sp macro="" textlink=""><xdr:nvSpPr><xdr:cNvPr id="${id}" name="${shapeName(s, i)}"/><xdr:cNvSpPr${isText ? ' txBox="1"' : ''}/></xdr:nvSpPr>` +
    `<xdr:spPr>${spPrInner(s)}</xdr:spPr>${tx}</xdr:sp>`
  )
}

function cellRef(col: number, row: number) {
  let c = ''
  let n = col + 1
  while (n > 0) {
    const m = (n - 1) % 26
    c = String.fromCharCode(65 + m) + c
    n = Math.floor((n - 1) / 26)
  }
  return `${c}${row + 1}`
}

/** 表（任意）と図形グループを1シートに収めた .xlsx を生成 */
export function buildXlsx(drawing: OfficeDrawing, opts: { sheetName?: string; rows?: SheetRow[]; colWidths?: number[] } = {}): Uint8Array {
  const { sheetName = 'レイアウト', rows = [], colWidths = [22, 30] } = opts

  const sheetData = rows
    .map((row, r) => {
      const cells = row
        .map((v, c) => {
          const ref = cellRef(c, r)
          const style = r === 0 ? ' s="1"' : ''
          return typeof v === 'number'
            ? `<c r="${ref}"${style}><v>${v}</v></c>`
            : `<c r="${ref}" t="inlineStr"${style}><is><t xml:space="preserve">${esc(v)}</t></is></c>`
        })
        .join('')
      return `<row r="${r + 1}">${cells}</row>`
    })
    .join('')
  const cols = colWidths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')

  const sheet =
    XML_HEAD +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${NS_R}">` +
    `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>` +
    `<cols>${cols}</cols><sheetData>${sheetData}</sheetData>` +
    `<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>` +
    // 印刷時は横1ページに収める
    `<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>` +
    `<drawing r:id="rId1"/></worksheet>`

  const children = drawing.shapes.map((s, i) => xlsxShape(s, i + 3, i)).join('')
  const anchorRow = rows.length ? rows.length + 1 : 0
  const drawingXml =
    XML_HEAD +
    `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="${NS_A}">` +
    `<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${anchorRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>` +
    `<xdr:ext cx="${emu(drawing.width)}" cy="${emu(drawing.height)}"/>` +
    `<xdr:grpSp><xdr:nvGrpSpPr><xdr:cNvPr id="2" name="${esc(drawing.name)}"/><xdr:cNvGrpSpPr/></xdr:nvGrpSpPr>` +
    `<xdr:grpSpPr>${groupXfrm(drawing)}</xdr:grpSpPr>${children}</xdr:grpSp>` +
    `<xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`

  const styles =
    XML_HEAD +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<fonts count="2"><font><sz val="11"/><name val="${FONT}"/><family val="3"/><charset val="128"/></font>` +
    `<font><b/><sz val="12"/><name val="${FONT}"/><family val="3"/><charset val="128"/></font></fonts>` +
    `<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`

  const files: Record<string, string> = {
    '[Content_Types].xml':
      XML_HEAD +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
      `<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>` +
      `</Types>`,
    '_rels/.rels':
      XML_HEAD +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="${NS_R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':
      XML_HEAD +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${NS_R}">` +
      `<sheets><sheet name="${esc(sheetName.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':
      XML_HEAD +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="${NS_R}/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="${NS_R}/styles" Target="styles.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': sheet,
    'xl/worksheets/_rels/sheet1.xml.rels':
      XML_HEAD +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="${NS_R}/drawing" Target="../drawings/drawing1.xml"/></Relationships>`,
    'xl/drawings/drawing1.xml': drawingXml,
    'xl/styles.xml': styles,
  }
  return zipFiles(files)
}

// ───────────────────────── Word (.docx) ─────────────────────────

function docxShape(s: OfficeShape, id: number, i: number): string {
  let tx = ''
  if (s.kind === 'rect' && s.text) {
    const t = s.text
    tx =
      `<wps:txbx><w:txbxContent><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>` +
      `<w:r><w:rPr><w:rFonts w:ascii="${FONT}" w:eastAsia="${FONT}" w:hAnsi="${FONT}"/>${t.bold ? '<w:b/>' : ''}` +
      `<w:color w:val="${hex(t.color ?? '#000000')}"/><w:sz w:val="${Math.round(t.sizePt * 2)}"/></w:rPr>` +
      `<w:t xml:space="preserve">${esc(t.text)}</w:t></w:r></w:p></w:txbxContent></wps:txbx>`
  }
  const isText = s.kind === 'rect' && s.text && !s.fill && !s.stroke
  return (
    `<wps:wsp><wps:cNvPr id="${id}" name="${shapeName(s, i)}"/><wps:cNvSpPr${isText ? ' txBox="1"' : ''}/>` +
    `<wps:spPr>${spPrInner(s)}</wps:spPr>${tx}<wps:bodyPr ${bodyPrAttrs(s.kind === 'rect' ? s.text : undefined)}><a:noAutofit/></wps:bodyPr></wps:wsp>`
  )
}

/** 見出し段落（任意）と図形グループを配置した A4縦 の .docx を生成 */
export function buildDocx(drawing: OfficeDrawing, opts: { title?: string; lines?: string[] } = {}): Uint8Array {
  const para = (text: string, bold = false, sizePt = 10.5) =>
    `<w:p><w:pPr><w:spacing w:before="0" w:after="60"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="${FONT}" w:eastAsia="${FONT}" w:hAnsi="${FONT}"/>` +
    `${bold ? '<w:b/>' : ''}<w:sz w:val="${Math.round(sizePt * 2)}"/></w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`

  const children = drawing.shapes.map((s, i) => docxShape(s, i + 3, i)).join('')
  // 「行内」配置のグループは Word でロック扱いになりグループ解除できないため、
  // 浮動配置（上下に折り返し）で段落に固定する
  const drawingPara =
    `<w:p><w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="251659264"` +
    ` behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1">` +
    `<wp:simplePos x="0" y="0"/>` +
    `<wp:positionH relativeFrom="column"><wp:posOffset>0</wp:posOffset></wp:positionH>` +
    `<wp:positionV relativeFrom="paragraph"><wp:posOffset>0</wp:posOffset></wp:positionV>` +
    `<wp:extent cx="${emu(drawing.width)}" cy="${emu(drawing.height)}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>` +
    `<wp:wrapTopAndBottom/>` +
    `<wp:docPr id="1" name="${esc(drawing.name)}"/><wp:cNvGraphicFramePr/>` +
    `<a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup">` +
    `<wpg:wgp><wpg:cNvGrpSpPr/><wpg:grpSpPr>${groupXfrm(drawing)}</wpg:grpSpPr>${children}</wpg:wgp>` +
    `</a:graphicData></a:graphic></wp:anchor></w:drawing></w:r></w:p>`

  const body =
    (opts.title ? para(opts.title, true, 14) : '') +
    (opts.lines ?? []).map((l) => para(l)).join('') +
    // Word は浮動図形を置いた段落の「直前の段落」を図の下へ押し出すことがあるため、極小の空段落を挟む
    `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:rPr><w:sz w:val="4"/></w:rPr></w:pPr></w:p>` +
    drawingPara +
    // 図の段落が文書の最終段落だと、直前の段落が図の下に回り込むことがあるため空段落を置く
    `<w:p/>` +
    // A4縦・余白20mm
    `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>`

  const document =
    XML_HEAD +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${NS_R}"` +
    ` xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="${NS_A}"` +
    ` xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"` +
    ` xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup">` +
    `<w:body>${body}</w:body></w:document>`

  const files: Record<string, string> = {
    '[Content_Types].xml':
      XML_HEAD +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
      `</Types>`,
    '_rels/.rels':
      XML_HEAD +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="${NS_R}/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/document.xml': document,
  }
  return zipFiles(files)
}

// ───────────────────────── 共通 ─────────────────────────

function zipFiles(files: Record<string, string>): Uint8Array {
  const entries: Record<string, Uint8Array> = {}
  for (const [path, content] of Object.entries(files)) entries[path] = strToU8(content)
  return zipSync(entries, { level: 6 })
}

export const MIME = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
} as const

/** バイト列をファイルとしてダウンロードさせる */
export function downloadBytes(bytes: Uint8Array, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
