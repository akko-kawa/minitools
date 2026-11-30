import { useMemo, useState } from 'react'
import { downloadBlob, XLSX_MIME } from '../../lib/download'
import { makeISO, todayISO, ymd } from '../../lib/isoDate'
import { formatWareki } from '../../lib/wareki'
import { SAMPLE_BULK, bulkTsv, computeBulk, parseBulk } from './bulk'

interface Props {
  onToast: (msg: string) => void
  copy: (text: string) => Promise<boolean>
}

export default function BulkTab({ onToast, copy }: Props) {
  const thisYear = ymd(todayISO())[0]
  // ※ 名簿は個人情報のため URL・端末に保存しない（ページを閉じると消える）
  const [text, setText] = useState('')
  const [base, setBase] = useState(todayISO())
  const [busy, setBusy] = useState(false)

  const baseValid = /^\d{4}-\d{2}-\d{2}$/.test(base)
  const parsed = useMemo(() => parseBulk(text), [text])
  const rows = useMemo(() => (baseValid ? computeBulk(parsed, base) : []), [parsed, base, baseValid])
  const errors = rows.filter((r) => r.error).length

  const handleExcel = async () => {
    setBusy(true)
    try {
      const [mod, { buildBulkXlsx }] = await Promise.all([import('exceljs'), import('./excel')])
      const ExcelJS = ((mod as unknown as { default?: typeof mod }).default ?? mod) as typeof mod
      downloadBlob(await buildBulkXlsx(ExcelJS, rows, base), `年齢一覧_${base.replace(/-/g, '')}時点.xlsx`, XLSX_MIME)
      onToast('Excelファイルを保存しました')
    } catch (e) {
      console.error(e)
      onToast('Excelファイルの作成に失敗しました')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:self-start">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">生年月日の名簿（1行1件）</span>
            <span className="flex gap-1.5">
              <button type="button" onClick={() => setText(SAMPLE_BULK)} className="rounded-full border border-teal-300 px-3 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50">
                サンプルを試す
              </button>
              <button type="button" onClick={() => text && window.confirm('入力をクリアしますか？') && setText('')} className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-500 hover:bg-slate-50">
                クリア
              </button>
            </span>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={12}
            spellCheck={false}
            placeholder={'山田 太郎\t1985/5/20\n佐藤 花子\tS62.11.3\n1990-04-01\n…\n\n※ Excelの「氏名」「生年月日」2列をそのまま貼り付けOK'}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-[15px] leading-relaxed outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
          />
          <p className="text-xs leading-relaxed text-slate-400">
            「名前[Tab]生年月日」「名前,生年月日」の2列、または生年月日だけの1列。1985/5/20・1985-05-20・19850520・S60.5.20・昭和60年5月20日・H元.1.8 などに対応。
          </p>
        </div>
        <div>
          <span className="mb-1 block text-sm font-medium text-slate-600">基準日（この日時点の満年齢）</span>
          <input
            type="date"
            value={base}
            onChange={(e) => setBase(e.target.value)}
            className="h-11 w-full rounded-lg border border-slate-200 px-3 text-base outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
          />
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setBase(todayISO())} className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:border-teal-400">
              今日
            </button>
            {[thisYear, thisYear + 1].map((yy) => (
              <button key={yy} type="button" onClick={() => setBase(makeISO(yy, 4, 1))} className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:border-teal-400">
                {yy}年4月1日
              </button>
            ))}
          </div>
          {baseValid && <p className="mt-1 text-xs text-slate-400">{formatWareki(base)}時点</p>}
        </div>
      </section>

      <section className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-bold text-slate-700">{rows.length}件</span>
          {errors > 0 && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-700">エラー {errors}件</span>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExcel}
            disabled={!rows.length || busy}
            className="min-h-11 rounded-xl bg-[#1d6f42] px-3 text-sm font-bold text-white hover:brightness-110 disabled:opacity-40"
          >
            {busy ? '作成中…' : 'Excel (.xlsx) で保存'}
          </button>
          <button
            type="button"
            onClick={async () => onToast((await copy(bulkTsv(rows))) ? '結果をコピーしました（Excelに貼り付けできます）' : 'コピーできませんでした')}
            disabled={!rows.length}
            className="min-h-11 rounded-xl border border-teal-600 bg-white px-3 text-sm font-bold text-teal-700 hover:bg-teal-50 disabled:opacity-40"
          >
            表をコピー（タブ区切り）
          </button>
        </div>
        {rows.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
            名簿を貼り付けると、ここに変換結果が表示されます。「サンプルを試す」で動きを確認できます。
          </div>
        ) : (
          <div className="max-h-[70vh] overflow-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead className="sticky top-0 bg-slate-100 text-left text-xs text-slate-600">
                <tr>
                  {['No', '氏名', '生年月日（西暦）', '生年月日（和暦）', '満年齢', '干支', 'エラー'].map((h) => (
                    <th key={h} className="whitespace-nowrap px-2 py-2">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.no} className={`border-b border-slate-100 ${r.error ? 'bg-rose-50' : ''}`}>
                    <td className="px-2 py-1.5 text-center text-slate-400 tabular-nums">{r.no}</td>
                    <td className="px-2 py-1.5">{r.name}</td>
                    <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">{r.seireki}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">{r.wareki}</td>
                    <td className="px-2 py-1.5 text-center font-bold tabular-nums">{r.age ?? ''}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">{r.eto}</td>
                    <td className="px-2 py-1.5 text-xs text-rose-700">{r.error && `${r.error}（入力：${r.raw}）`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
