export interface Edge {
  from: string
  to: string
  line: string
  mode: string
}

export interface Segment {
  /** null = lintas utama; selain itu id stasiun tempat cabang berawal. */
  branchFrom: string | null
  stations: string[]
}

export interface Line {
  name: string
  mode: string
  segments: Segment[]
}

/** Sambungan jalan kaki antarstasiun bukan jalur kereta; hanya dipakai untuk info transit. */
export const WALK_MODE = 'transfer'

type Graph = Map<string, Set<string>>

/** Lintasan terpanjang tanpa stasiun berulang. Jalur kereta kecil, jadi penelusuran penuh masih murah. */
function longestPath(graph: Graph, start: string): string[] {
  let best: string[] = []
  const path = [start]
  const seen = new Set(path)
  const walk = (node: string) => {
    if (path.length > best.length) best = [...path]
    for (const next of graph.get(node) ?? []) {
      if (seen.has(next)) continue
      seen.add(next)
      path.push(next)
      walk(next)
      path.pop()
      seen.delete(next)
    }
  }
  walk(start)
  return best
}

const pair = (a: string, b: string) => [a, b].sort().join('|')

/** Urutkan tiap jalur: satu lintas utama, sisanya cabang (termasuk putaran yang kembali ke lintas utama). */
export function buildLines(edges: Edge[]): Line[] {
  const byName = new Map<string, { mode: string; graph: Graph }>()
  for (const e of edges) {
    if (e.mode === WALK_MODE) continue
    const line = byName.get(e.line) ?? { mode: e.mode, graph: new Map() }
    byName.set(e.line, line)
    for (const [a, b] of [[e.from, e.to], [e.to, e.from]] as const) {
      line.graph.set(a, (line.graph.get(a) ?? new Set()).add(b))
    }
  }

  return [...byName].map(([name, { mode, graph }]) => {
    const ends = [...graph.keys()].filter((k) => graph.get(k)!.size === 1)
    const starts = ends.length > 0 ? ends : [...graph.keys()]
    const main = starts.map((s) => longestPath(graph, s)).reduce((a, b) => (b.length > a.length ? b : a), [])
    const used = new Set(main.slice(1).map((s, i) => pair(main[i]!, s)))
    const shown = new Set(main)
    const segments: Segment[] = [{ branchFrom: null, stations: main }]

    // Sambungan yang belum tergambar ditelusuri dari stasiun yang sudah tampil
    const queue = [...main]
    for (const from of queue) {
      for (const first of graph.get(from) ?? []) {
        if (used.has(pair(from, first))) continue
        const stations: string[] = []
        let previous = from
        let node: string | undefined = first
        while (node) {
          used.add(pair(previous, node))
          stations.push(node)
          if (shown.has(node)) break
          shown.add(node)
          queue.push(node)
          previous = node
          node = [...(graph.get(previous) ?? [])].find((n) => !used.has(pair(previous, n)))
        }
        segments.push({ branchFrom: from, stations })
      }
    }
    return { name, mode, segments }
  })
}

/** Jalur lain yang bisa dinaiki dari stasiun ini, langsung atau lewat jalan kaki. */
export function transfersAt(station: string, current: string, lines: Line[], edges: Edge[]): string[] {
  const nearby = new Set([station])
  for (const e of edges) {
    if (e.mode !== WALK_MODE) continue
    if (e.from === station) nearby.add(e.to)
    if (e.to === station) nearby.add(e.from)
  }
  return lines
    .filter((l) => l.name !== current && l.segments.some((s) => s.stations.some((id) => nearby.has(id))))
    .map((l) => l.name)
}
