/**
 * 班分けロジック（UI非依存）。名簿はこの端末内でのみ処理する。
 */

export interface Member {
  /** 名簿上の順番（0始まり） */
  id: number
  name: string
  /** 属性（任意。空文字なら属性なし） */
  attr: string
}

export type Naming = 'alpha' | 'num' | 'group'

export const NAMING_OPTIONS: { value: Naming; label: string }[] = [
  { value: 'alpha', label: 'A班・B班…' },
  { value: 'num', label: '1班・2班…' },
  { value: 'group', label: 'グループ1…' },
]

export function groupName(i: number, naming: Naming): string {
  if (naming === 'num') return `${i + 1}班`
  if (naming === 'group') return `グループ${i + 1}`
  return i < 26 ? `${String.fromCharCode(65 + i)}班` : `${i + 1}班`
}

export interface PairRule {
  a: string
  b: string
  /** ng=同じ班にしない / together=同じ班にする */
  type: 'ng' | 'together'
}

/** 1行1名。タブ（なければカンマ）区切りの2列目を属性として読む */
export function parseRoster(text: string): Member[] {
  const members: Member[] = []
  const lines = text.split(/\r?\n/)
  lines.forEach((raw, i) => {
    const line = raw.trim()
    if (!line) return
    const cols = (line.includes('\t') ? line.split('\t') : line.split(/[,，]/)).map((c) => c.trim())
    const name = cols[0]
    if (!name) return
    // 1行目が見出し（氏名・名前など）なら読み飛ばす
    if (i === 0 && members.length === 0 && /^(氏名|名前|お名前|name)$/i.test(name)) return
    members.push({ id: members.length, name: name.slice(0, 40), attr: (cols[1] ?? '').slice(0, 30) })
  })
  return members
}

export const NO_ATTR = '属性なし'

/** 属性ごとの人数（多い順。属性なしは最後） */
export function attrBreakdown(members: Member[]): [string, number][] {
  const map = new Map<string, number>()
  for (const m of members) map.set(m.attr, (map.get(m.attr) ?? 0) + 1)
  return [...map.entries()]
    .sort((a, b) => (a[0] === '' ? 1 : b[0] === '' ? -1 : b[1] - a[1] || a[0].localeCompare(b[0], 'ja')))
    .map(([k, v]) => [k || NO_ATTR, v])
}

export const hasAttributes = (members: Member[]) => members.some((m) => m.attr !== '')

/** N人を k班に分けたときの各班の人数（差は最大1人。前の班ほど多い） */
export function targetSizes(n: number, k: number): number[] {
  if (k <= 0) return []
  const base = Math.floor(n / k)
  return Array.from({ length: k }, (_, i) => base + (i < n - base * k ? 1 : 0))
}

/** 「6名×2班、5名×2班」形式の要約 */
export function sizesSummary(sizes: number[]): string {
  const map = new Map<number, number>()
  for (const s of sizes) map.set(s, (map.get(s) ?? 0) + 1)
  return [...map.entries()].sort((a, b) => b[0] - a[0]).map(([size, cnt]) => `${size}名×${cnt}班`).join('、')
}

// ───────── 乱数（偏りの少ない暗号用乱数） ─────────

function randInt(n: number): number {
  if (n <= 1) return 0
  const buf = new Uint32Array(1)
  const limit = Math.floor(0x1_0000_0000 / n) * n // 剰余による偏りを除く
  do crypto.getRandomValues(buf)
  while (buf[0] >= limit)
  return buf[0] % n
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const pickRandom = <T,>(arr: T[]): T | undefined => (arr.length ? arr[randInt(arr.length)] : undefined)

// ───────── 制約（ペア）の解決 ─────────

/** 名前で登録されたペアを id のペアに展開（同名がいれば全員に適用） */
function resolvePairs(members: Member[], pairs: PairRule[]) {
  const byName = new Map<string, number[]>()
  for (const m of members) byName.set(m.name, [...(byName.get(m.name) ?? []), m.id])
  const ng: [number, number][] = []
  const together: [number, number][] = []
  for (const p of pairs) {
    for (const a of byName.get(p.a) ?? []) {
      for (const b of byName.get(p.b) ?? []) {
        if (a === b) continue
        ;(p.type === 'ng' ? ng : together).push([a, b])
      }
    }
  }
  return { ng, together }
}

export interface Violations {
  ng: [string, string][]
  together: [string, string][]
}

/** 現在の班構成で守れていないペア */
export function findViolations(members: Member[], groups: number[][], pairs: PairRule[]): Violations {
  const groupOf = new Map<number, number>()
  groups.forEach((g, gi) => g.forEach((id) => groupOf.set(id, gi)))
  const { ng, together } = resolvePairs(members, pairs)
  const name = (id: number) => members[id]?.name ?? ''
  return {
    ng: ng.filter(([a, b]) => groupOf.has(a) && groupOf.get(a) === groupOf.get(b)).map(([a, b]) => [name(a), name(b)]),
    together: together.filter(([a, b]) => groupOf.has(a) && groupOf.get(a) !== groupOf.get(b)).map(([a, b]) => [name(a), name(b)]),
  }
}

// ───────── 班分け本体 ─────────

export interface GroupingOptions {
  balance: boolean
  pairs: PairRule[]
}

export interface GroupingResult {
  /** 各班のメンバー id（名簿順） */
  groups: number[][]
  violations: Violations
  /** 「同じ班にしたい」組が大きすぎて人数を均等にできなかった */
  uneven: boolean
}

const PENALTY = 1000

/**
 * members を k 班に分ける。
 * 1) 同じ班にしたい組をまとめて配置 → 2) 2人の入れ替えをくり返し、NGペア・属性の偏りを減らす。
 * これを数回やり直して最もよい結果を返す。
 */
export function makeGroups(members: Member[], k: number, opts: GroupingOptions): GroupingResult {
  const N = members.length
  k = Math.max(1, Math.min(k, N))
  if (N === 0) return { groups: [], violations: { ng: [], together: [] }, uneven: false }

  const sizes = targetSizes(N, k)
  const { ng, together } = resolvePairs(members, opts.pairs)
  const attrs = [...new Set(members.map((m) => m.attr))]
  const attrOf = members.map((m) => attrs.indexOf(m.attr))
  const useBalance = opts.balance && attrs.length > 1
  const total = attrs.map((_, a) => attrOf.filter((x) => x === a).length)
  const ngAdj: number[][] = members.map(() => [])
  const togAdj: number[][] = members.map(() => [])
  for (const [a, b] of ng) (ngAdj[a].push(b), ngAdj[b].push(a))
  for (const [a, b] of together) (togAdj[a].push(b), togAdj[b].push(a))
  const needSearch = useBalance || ng.length > 0 || together.length > 0

  // 同じ班にしたい組（連結成分）
  const parent = members.map((_, i) => i)
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])))
  for (const [a, b] of together) parent[find(a)] = find(b)
  const clusterMap = new Map<number, number[]>()
  for (let i = 0; i < N; i++) clusterMap.set(find(i), [...(clusterMap.get(find(i)) ?? []), i])

  const runOnce = () => {
    const groupOf = new Int32Array(N)
    const members_: number[][] = sizes.map(() => [])
    const cnt = sizes.map(() => new Array<number>(attrs.length).fill(0))
    let uneven = false

    // 大きい組から順に、空きがあり条件の良い班へ入れる
    const clusters = shuffle([...clusterMap.values()]).sort((a, b) => b.length - a.length)
    for (const cl of clusters) {
      let cand = sizes.map((_, g) => g).filter((g) => sizes[g] - members_[g].length >= cl.length)
      if (!cand.length) {
        uneven = true
        const maxFree = Math.max(...sizes.map((s, g) => s - members_[g].length))
        cand = sizes.map((_, g) => g).filter((g) => sizes[g] - members_[g].length === maxFree)
      }
      let best = cand[0]
      let bestScore = Infinity
      for (const g of shuffle(cand)) {
        let score = 0
        for (const m of cl) {
          score += ngAdj[m].filter((x) => members_[g].includes(x)).length * PENALTY
          if (useBalance) score += cnt[g][attrOf[m]] / sizes[g]
        }
        score -= ((sizes[g] - members_[g].length) / sizes[g]) * 0.01 // 空きが多い班をやや優先
        if (score < bestScore) (bestScore = score), (best = g)
      }
      for (const m of cl) {
        members_[best].push(m)
        groupOf[m] = best
        cnt[best][attrOf[m]]++
      }
    }

    const groupSize = members_.map((g) => g.length)
    const pairCost = (x: number) => {
      let c = 0
      for (const y of ngAdj[x]) if (groupOf[y] === groupOf[x]) c++
      for (const y of togAdj[x]) if (groupOf[y] !== groupOf[x]) c++
      return c
    }
    const dev = (g: number, a: number) => {
      const d = cnt[g][a] - (total[a] * groupSize[g]) / N
      return d * d
    }

    // 2人の入れ替えによる改善（人数は変わらない）
    if (needSearch && k > 1) {
      const iterations = Math.min(40000, N * 300)
      for (let it = 0; it < iterations; it++) {
        const a = randInt(N)
        const b = randInt(N)
        const ga = groupOf[a]
        const gb = groupOf[b]
        if (ga === gb) continue
        const aa = attrOf[a]
        const ab = attrOf[b]
        // 変更前のコスト
        let before = (pairCost(a) + pairCost(b)) * PENALTY
        if (useBalance && aa !== ab) before += dev(ga, aa) + dev(ga, ab) + dev(gb, aa) + dev(gb, ab)
        // 入れ替えてみる
        groupOf[a] = gb
        groupOf[b] = ga
        if (aa !== ab) (cnt[ga][aa]--, cnt[gb][aa]++, cnt[gb][ab]--, cnt[ga][ab]++)
        let after = (pairCost(a) + pairCost(b)) * PENALTY
        if (useBalance && aa !== ab) after += dev(ga, aa) + dev(ga, ab) + dev(gb, aa) + dev(gb, ab)
        // 悪化したら戻す（同点はランダムに採用して偏りを防ぐ）
        if (after > before + 1e-9 || (Math.abs(after - before) <= 1e-9 && randInt(2) === 0)) {
          groupOf[a] = ga
          groupOf[b] = gb
          if (aa !== ab) (cnt[ga][aa]++, cnt[gb][aa]--, cnt[gb][ab]++, cnt[ga][ab]--)
        }
      }
    }

    const groups = sizes.map(() => [] as number[])
    for (let i = 0; i < N; i++) groups[groupOf[i]].push(i)
    // 総コスト
    let cost = 0
    for (let i = 0; i < N; i++) cost += pairCost(i) * PENALTY
    if (useBalance) for (let g = 0; g < k; g++) for (let a = 0; a < attrs.length; a++) cost += dev(g, a)
    return { groups, cost, uneven }
  }

  let best = runOnce()
  if (needSearch) {
    for (let r = 0; r < 7 && best.cost > 1e-9; r++) {
      const next = runOnce()
      if (next.cost < best.cost) best = next
    }
  }
  return { groups: best.groups, violations: findViolations(members, best.groups, opts.pairs), uneven: best.uneven }
}

// ───────── 出力用テキスト ─────────

export function resultText(title: string, names: string[], members: Member[], groups: number[][], leaders: (number | null)[]): string {
  const lines: string[] = []
  if (title.trim()) lines.push(`【${title.trim()}】`)
  lines.push(`全${groups.reduce((a, g) => a + g.length, 0)}名・${groups.length}班`)
  groups.forEach((g, gi) => {
    lines.push('', `■${names[gi]}（${g.length}名）`)
    for (const id of g) {
      const m = members[id]
      lines.push(`${leaders[gi] === id ? '★' : '・'}${m.name}${m.attr ? `（${m.attr}）` : ''}`)
    }
  })
  if (leaders.some((l) => l !== null)) lines.push('', '★＝リーダー')
  return lines.join('\n')
}

export const SAMPLE_ROSTER = [
  '佐藤 健太, 営業部', '鈴木 美咲, 総務部', '高橋 翔, 開発部', '田中 陽子, 営業部', '伊藤 大輔, 開発部', '渡辺 さくら, 総務部',
  '山本 拓也, 営業部', '中村 愛, 開発部', '小林 誠, 総務部', '加藤 結衣, 営業部', '吉田 亮, 開発部', '山田 七海, 総務部',
  '佐々木 悠斗, 営業部', '山口 彩花, 開発部', '松本 直樹, 総務部', '井上 真由, 営業部', '木村 蓮, 開発部', '林 千尋, 総務部',
  '斎藤 和也, 営業部', '清水 杏, 開発部', '山崎 圭, 総務部', '森 優花, 営業部', '池田 隼, 開発部', '橋本 遥, 総務部',
].join('\n')
