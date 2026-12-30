import { describe, expect, it } from 'vitest'

import stations from '../../../data/stations.json'
import { POSITIONS } from './mapLayout'

describe('tata letak Peta Lengkap', () => {
  it('setiap stasiun di data punya posisi sendiri', () => {
    expect(stations.filter((s) => !POSITIONS.has(`${s.mode}:${s.name}`)).map((s) => s.name)).toEqual([])
    const points = stations.map((s) => POSITIONS.get(`${s.mode}:${s.name}`)!.join(','))
    expect(new Set(points).size).toBe(stations.length)
  })
})
