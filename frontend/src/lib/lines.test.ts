import { describe, expect, it } from 'vitest'

import edges from '../../../data/edges.json'
import { buildLines, transfersAt, WALK_MODE } from './lines'

const edge = (from: string, to: string, line = 'L', mode = 'krl') => ({ from, to, line, mode })

describe('buildLines', () => {
  it('memisahkan cabang dan putaran dari lintas utama', () => {
    const [line] = buildLines([edge('a', 'b'), edge('b', 'c'), edge('c', 'd'), edge('b', 'x')])
    expect(line!.segments).toEqual([
      { branchFrom: null, stations: ['a', 'b', 'c', 'd'] },
      { branchFrom: 'b', stations: ['x'] },
    ])
  })

  it('data asli: setiap sambungan kereta tergambar tepat satu kali', () => {
    const lines = buildLines(edges)
    const drawn = lines.flatMap((l) =>
      l.segments.flatMap((s) => {
        const path = s.branchFrom ? [s.branchFrom, ...s.stations] : s.stations
        return path.slice(1).map((to, i) => [l.name, ...[path[i]!, to].sort()].join('|'))
      }),
    )
    const expected = edges.filter((e) => e.mode !== WALK_MODE).map((e) => [e.line, ...[e.from, e.to].sort()].join('|'))
    expect(drawn.sort()).toEqual([...new Set(expected)].sort())
  })

  it('menghitung transit lewat jalan kaki', () => {
    const data = [edge('a', 'b', 'A'), edge('c', 'd', 'C'), edge('b', 'c', 'Jalan kaki', WALK_MODE)]
    expect(transfersAt('b', 'A', buildLines(data), data)).toEqual(['C'])
  })
})
