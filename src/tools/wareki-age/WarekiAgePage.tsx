import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AdSlot from '../../components/AdSlot'
import ToolCard from '../../components/ToolCard'
import Segmented from '../../components/ui/Segmented'
import { tools } from '../../data/tools'
import { usePageMeta } from '../../hooks/usePageMeta'
import { copyText } from '../../lib/exportSvgPng'
import BulkTab from './BulkTab'
import Guide from './Guide'
import ToolDates from '../../components/ToolDates'
import ToolSupplement from '../../components/ToolSupplement'
import ToolScreenshots from '../../components/ToolScreenshots'
import PersonalTab from './PersonalTab'
import TableTab from './TableTab'

const TITLE = '年齢・卒業年度 早見表'
const SEO_TITLE = '年齢・卒業年度の早見表｜生年月日から和暦・学歴を計算'
const RELATED = ['otoshidama', 'business-days']

type Tab = 'personal' | 'table' | 'bulk'
const TABS: { value: Tab; label: string; sub: string }[] = [
  { value: 'personal', label: '個人計算', sub: '年齢・入学卒業年度' },
  { value: 'table', label: '早見表', sub: '和暦・西暦・年齢' },
  { value: 'bulk', label: '名簿の一括変換', sub: 'Excel出力' },
]

export default function WarekiAgePage() {
  usePageMeta({
    title: SEO_TITLE,
    description:
      '生年月日から和暦・西暦・満年齢・数え年・干支・早生まれを計算し、小学校〜大学院の入学・卒業年度を一覧表示。履歴書の学歴コピー、明治〜令和の早見表、名簿の生年月日をまとめて変換しExcel出力。データはサーバーに送信されません。',
  })

  const [searchParams, setSearchParams] = useSearchParams()
  const initial = searchParams.get('tab')
  // URL に保存するのはタブだけ（生年月日・名簿は個人情報のため URL・端末に保存しない）
  const [tab, setTab] = useState<Tab>(initial === 'table' || initial === 'bulk' ? initial : 'personal')
  const [toast, setToast] = useState('')

  useEffect(() => {
    setSearchParams(tab === 'personal' ? {} : { tab }, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(''), 2200)
    return () => window.clearTimeout(t)
  }, [toast])

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold leading-tight">{TITLE}</h1>
        <ToolDates toolId="wareki-age" />
        <p className="mt-2 text-sm text-slate-500">
          生年月日から和暦・年齢・干支・早生まれ・入学卒業年度を計算。明治〜令和の早見表や、名簿の生年月日の一括変換（Excel出力）もできます。
        </p>
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          <span aria-hidden="true">🔒</span>
          <span>
            入力した生年月日や名簿は、お使いの端末のブラウザ内だけで計算され、<b>サーバーへの送信・保存は一切行いません</b>。URLにも含まれません。
          </span>
        </p>
      </header>

      <Segmented label="機能を選ぶ" value={tab} options={TABS} onChange={setTab} cols={3} />

      {/* タブを切り替えても入力が消えないよう、非表示にするだけにする */}
      <div hidden={tab !== 'personal'}>
        <PersonalTab onToast={setToast} copy={copyText} />
      </div>
      <div hidden={tab !== 'table'}>
        <TableTab />
      </div>
      <div hidden={tab !== 'bulk'}>
        <BulkTab onToast={setToast} copy={copyText} />
      </div>

      <AdSlot slot="wareki-age-bottom" label="広告（ツール下部）" />

      <ToolScreenshots toolId="wareki-age" />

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

      <ToolSupplement toolId="wareki-age" />

      <Guide />

      {toast && (
        <div role="status" className="fixed left-1/2 top-20 z-40 max-w-[90vw] -translate-x-1/2 rounded-full bg-slate-800 px-5 py-2.5 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  )
}
