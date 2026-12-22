import { tools } from '../data/tools'
import PageDates from './PageDates'

/** ツールページの h1 の下に置く公開日・最終更新日（値は tools.ts から） */
export default function ToolDates({ toolId }: { toolId: string }) {
  const t = tools.find((x) => x.id === toolId)
  if (!t) return null
  return <PageDates published={t.publishedAt} updated={t.updatedAt} />
}
