import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AdSlot from '../../components/AdSlot'
import ToolCard from '../../components/ToolCard'
import NumberField from '../../components/ui/NumberField'
import Segmented from '../../components/ui/Segmented'
import { tools } from '../../data/tools'
import { usePageMeta } from '../../hooks/usePageMeta'
import { copyText, downloadSvgAsPng } from '../../lib/exportSvgPng'
import { capacitySummary, computeLayout } from './calc'
import Guide from './Guide'
import ToolDates from '../../components/ToolDates'
import ToolSupplement from '../../components/ToolSupplement'
import ToolScreenshots from '../../components/ToolScreenshots'
import LayoutDiagram from './LayoutDiagram'
import {
  DEFAULT_FORM,
  DESK_PRESETS,
  LAYOUT_OPTIONS,
  LIMITS,
  MODE_OPTIONS,
  layoutLabel,
  parseForm,
  toParams,
  toSearchParams,
  type FormState,
} from './state'

const TITLE = '会場レイアウト＆収容人数シミュレーター'
const RELATED = ['timetable', 'group-maker']

function Stat({ label, value, unit, accent, note }: { label: string; value: string; unit?: string; accent?: boolean; note?: string }) {
  return (
    <div className={`rounded-xl p-3 ${accent ? 'bg-teal-600 text-white' : 'border border-slate-200 bg-white'}`}>
      <div className={`text-xs ${accent ? 'text-teal-100' : 'text-slate-500'}`}>{label}</div>
      <div className="mt-0.5 text-2xl font-bold tabular-nums">
        {value}
        {unit && <span className={`ml-0.5 text-sm font-medium ${accent ? 'text-teal-100' : 'text-slate-500'}`}>{unit}</span>}
      </div>
      {note && <div className={`mt-0.5 text-[11px] tabular-nums ${accent ? 'text-teal-100' : 'text-slate-500'}`}>{note}</div>}
    </div>
  )
}

export default function VenueLayoutPage() {
  usePageMeta({
    title: TITLE,
    description:
      '部屋の幅・奥行と長机サイズを入力するだけで、スクール形式・ロの字型・島型・シアター形式の最大収容人数、必要な机と椅子の数、1人あたり面積を自動計算。縮尺どおりのレイアウト図をPNGで保存できます。',
  })

  const [searchParams, setSearchParams] = useSearchParams()
  const [form, setForm] = useState<FormState>(() => parseForm(searchParams))
  const [toast, setToast] = useState('')
  const svgRef = useRef<SVGSVGElement>(null)

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))

  // 設定をURLに反映（Safari の replaceState 回数制限を避けるため少し遅延）
  useEffect(() => {
    const t = window.setTimeout(() => setSearchParams(toSearchParams(form), { replace: true }), 400)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(''), 2200)
    return () => window.clearTimeout(t)
  }, [toast])

  const params = useMemo(() => toParams(form), [form])
  const result = useMemo(() => computeLayout(params), [params])
  const isTheater = form.layout === 'theater'
  const area = params.roomW * params.roomD

  const isTarget = form.mode === 'target'
  const layoutName = layoutLabel(form.layout)

  /** PNG・Word の見出しに使う共通の要約文 */
  const summaryLines = () => {
    const deskInfo = isTheater ? '' : ` ／ 机 ${Math.round(params.deskW * 100)}×${Math.round(params.deskD * 100)}cm・${params.seatsPerDesk}人掛け`
    return [
      `会場レイアウト（${layoutName}）${isTarget ? `配置 ${result.capacity}人` : `最大 ${result.capacity}人`}`,
      capacitySummary(result),
      `部屋 ${params.roomW}m × ${params.roomD}m（${area.toFixed(1)}㎡）${deskInfo}`,
      `机 ${result.deskCount}台 ／ 椅子 ${result.chairCount}脚 ／ 1人あたり ${result.areaPerPerson ? result.areaPerPerson.toFixed(2) : '-'}㎡ ／ 前方 ${params.frontSpace}m・通路 ${params.aisle}m`,
    ]
  }

  const fileBase = () => `layout_${form.layout}_${params.roomW}x${params.roomD}m${isTarget ? `_${result.capacity}people` : ''}`

  const shareUrl = () => `${window.location.origin}${window.location.pathname}?${toSearchParams(form).toString()}`

  const handleCopy = async () => {
    const ok = await copyText(shareUrl())
    setToast(ok ? '設定URLをコピーしました' : 'コピーできませんでした')
  }

  const handleOffice = async (format: 'xlsx' | 'docx') => {
    const shapeCount = result.deskCount + result.chairCount
    if (shapeCount > 3000 && !window.confirm(`図形が約${shapeCount}個になり、Officeでの表示が重くなる可能性があります。出力しますか？`)) return
    try {
      // fflate などはボタンを押したときだけ読み込む
      const [{ buildXlsx, buildDocx, downloadBytes, MIME }, { toOfficeDrawing, toSheetRows }] = await Promise.all([
        import('../../lib/officeShapes'),
        import('./officeExport'),
      ])
      const drawing = toOfficeDrawing(params, result, layoutName)
      if (format === 'xlsx') {
        downloadBytes(buildXlsx(drawing, { sheetName: layoutName, rows: toSheetRows(params, result, layoutName) }), `${fileBase()}.xlsx`, MIME.xlsx)
      } else {
        const [title, ...lines] = summaryLines()
        downloadBytes(buildDocx(drawing, { title, lines }), `${fileBase()}.docx`, MIME.docx)
      }
      setToast(`${format === 'xlsx' ? 'Excel' : 'Word'}ファイルを保存しました`)
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'ファイルの作成に失敗しました')
    }
  }

  const handleDownload = async () => {
    if (!svgRef.current) return
    try {
      await downloadSvgAsPng(svgRef.current, `${fileBase()}.png`, { headerLines: summaryLines() })
      setToast('PNG画像を保存しました')
    } catch (e) {
      setToast(e instanceof Error ? e.message : '画像の保存に失敗しました')
    }
  }

  const stats = (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {isTarget ? (
        <Stat label="配置人数" value={String(result.capacity)} unit="人" accent note={`指定 ${result.requested}人 / 最大 ${result.maxCapacity}人`} />
      ) : (
        <Stat label="最大収容人数" value={String(result.capacity)} unit="人" accent />
      )}
      <Stat label="必要な机の数" value={isTheater ? '—' : String(result.deskCount)} unit={isTheater ? undefined : '台'} />
      <Stat label="必要な椅子の数" value={String(result.chairCount)} unit="脚" />
      <Stat label="1人あたり面積" value={result.areaPerPerson ? result.areaPerPerson.toFixed(2) : '—'} unit="㎡" />
    </div>
  )

  return (
    <div className="space-y-6 pb-20 lg:pb-0">
      <header>
        <h1 className="text-2xl font-bold leading-tight">{TITLE}</h1>
        <ToolDates toolId="venue-layout" />
        <p className="mt-2 text-sm text-slate-500">
          部屋の広さとレイアウト形式を選ぶと、収容人数と机・椅子の数を自動計算し、縮尺どおりの配置図を描きます。
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* 入力 */}
        <section aria-label="条件の入力" className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:self-start">
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="部屋の幅" unit="m" value={form.w} onChange={(v) => set('w', v)} step={0.5} min={LIMITS.room.min} max={LIMITS.room.max} />
            <NumberField label="部屋の奥行" unit="m" value={form.d} onChange={(v) => set('d', v)} step={0.5} min={LIMITS.room.min} max={LIMITS.room.max} />
          </div>
          <p className="-mt-3 text-xs text-slate-400">
            面積 {area.toFixed(1)}㎡（約{(area / 1.62).toFixed(1)}畳）／ 上側を前方として描画します
          </p>

          <Segmented label="レイアウト形式" value={form.layout} options={LAYOUT_OPTIONS} onChange={(v) => set('layout', v)} cols={2} />

          <div className="space-y-3">
            <Segmented label="配置する人数" value={form.mode} options={MODE_OPTIONS} onChange={(v) => set('mode', v)} cols={2} />
            {isTarget && (
              <NumberField
                label="参加予定人数"
                unit="人"
                value={form.n}
                onChange={(v) => set('n', v)}
                step={1}
                decimals={0}
                min={LIMITS.people.min}
                max={LIMITS.people.max}
                hint={`この条件での最大収容は ${result.maxCapacity}人です`}
              />
            )}
          </div>

          <Segmented
            label="長机のサイズ（cm）"
            value={form.desk}
            options={DESK_PRESETS.map((p) => ({ value: p.id, label: p.label }))}
            onChange={(v) => set('desk', v)}
            cols={4}
            disabled={isTheater}
          />
          {form.desk === 'custom' && !isTheater && (
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="机の幅" unit="cm" value={form.cw} onChange={(v) => set('cw', v)} step={5} min={LIMITS.deskCm.min} max={LIMITS.deskCm.max} decimals={0} />
              <NumberField label="机の奥行" unit="cm" value={form.cd} onChange={(v) => set('cd', v)} step={5} min={LIMITS.deskCm.min} max={LIMITS.deskCm.max} decimals={0} />
            </div>
          )}

          <Segmented
            label="1卓あたりの着席人数"
            value={form.seats}
            options={[
              { value: 2, label: '2人掛け', sub: 'ゆったり' },
              { value: 3, label: '3人掛け', sub: '標準' },
            ]}
            onChange={(v) => set('seats', v === 2 ? 2 : 3)}
            disabled={isTheater}
          />

          <div className="grid grid-cols-2 gap-3">
            <NumberField label="前方スペース" unit="m" value={form.front} onChange={(v) => set('front', v)} step={0.1} min={LIMITS.front.min} max={LIMITS.front.max} />
            <NumberField label="壁際・通路幅" unit="m" value={form.aisle} onChange={(v) => set('aisle', v)} step={0.1} min={LIMITS.aisle.min} max={LIMITS.aisle.max} />
          </div>

          <button
            type="button"
            onClick={() => setForm(DEFAULT_FORM)}
            className="w-full rounded-lg py-2 text-sm text-slate-500 hover:bg-slate-100"
          >
            初期値に戻す
          </button>
        </section>

        {/* 結果 */}
        <section aria-label="計算結果" className="min-w-0 space-y-4">
          {stats}

          {result.overBy > 0 && (
            <div role="alert" className="rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-800">
              <p className="text-base font-bold">
                この部屋には最大{result.maxCapacity}人までしか入りません（{result.overBy}人オーバー）
              </p>
              <p className="mt-1 text-sm">
                図は最大収容人数（{result.maxCapacity}人）で表示しています。広い部屋にする、余白を詰める、別のレイアウト形式にする、などをご検討ください。
              </p>
            </div>
          )}

          {result.warnings.length > 0 && (
            <ul className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              {result.warnings.map((w) => (
                <li key={w}>⚠ {w}</li>
              ))}
            </ul>
          )}

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
            <LayoutDiagram ref={svgRef} params={params} result={result} />
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleOffice('xlsx')}
                className="min-h-12 rounded-xl bg-[#1d6f42] px-4 text-sm font-bold text-white shadow-sm hover:brightness-110 active:scale-[0.98]"
              >
                Excelで保存
              </button>
              <button
                type="button"
                onClick={() => handleOffice('docx')}
                className="min-h-12 rounded-xl bg-[#2b579a] px-4 text-sm font-bold text-white shadow-sm hover:brightness-110 active:scale-[0.98]"
              >
                Wordで保存
              </button>
            </div>
            <p className="text-xs text-slate-500">
              机・椅子・寸法線がすべて<b>編集できる図形</b>として入ります。図はグループ化されているので、まとめて動かせます。図形をもう一度クリックすると1つずつ編集でき、右クリック→「グループ化」→「グループ解除」でばらばらにもできます。
              ※ ダウンロード直後は「保護ビュー」（読み取り専用）で開くことがあります。その場合は画面上部の「編集を有効にする」を押してください。
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-12 rounded-xl border border-teal-600 bg-white px-4 text-sm font-bold text-teal-700 hover:bg-teal-50 active:scale-[0.98]"
              >
                設定URLをコピー
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-600 hover:bg-slate-50 active:scale-[0.98]"
              >
                画像(PNG)で保存
              </button>
            </div>
          </div>
        </section>
      </div>

      <AdSlot slot="venue-layout-bottom" label="広告（ツール下部）" />

      <ToolScreenshots toolId="venue-layout" />

      <section className="space-y-3 print:hidden" aria-label="関連ツール">
        <h2 className="text-lg font-bold text-slate-800">あわせて使える関連ツール</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {tools
            .filter((x) => RELATED.includes(x.id))
            .map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
        </div>
      </section>

      <ToolSupplement toolId="venue-layout" />

      <Guide />

      {/* スマホ用：常に結果が見える下部バー */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between text-sm">
          <span className="font-medium text-slate-500">
            {layoutName}
            {isTarget && (
              <span className={`ml-2 text-xs ${result.overBy > 0 ? 'font-bold text-red-600' : 'text-slate-400'}`}>
                {result.overBy > 0 ? `${result.overBy}人オーバー` : `最大${result.maxCapacity}人`}
              </span>
            )}
          </span>
          <span>
            {isTarget ? '配置' : '最大'} <b className="text-xl text-teal-700 tabular-nums">{result.capacity}</b>人
            {!isTheater && <span className="ml-2 text-slate-500">机{result.deskCount}</span>}
            <span className="ml-2 text-slate-500">椅子{result.chairCount}</span>
          </span>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed left-1/2 top-20 z-40 -translate-x-1/2 rounded-full bg-slate-800 px-5 py-2.5 text-sm text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  )
}
