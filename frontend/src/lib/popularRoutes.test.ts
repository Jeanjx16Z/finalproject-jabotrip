import { describe, expect, it } from 'vitest'

import type { Station } from '../api/types'
import { pickStation, POPULAR_ROUTES } from './popularRoutes'

const st = (id: string, name: string, mode: string): Station => ({ id, name, mode, lines: [] })

describe('pickStation', () => {
  it('memilih kecocokan nama persis tanpa membedakan huruf besar/kecil', () => {
    const list = [st('1', 'Depok', 'krl'), st('2', 'Depok Baru', 'krl')]
    expect(pickStation(list, { name: 'depok' })?.id).toBe('1')
  })
  it('petunjuk moda membedakan stasiun senama', () => {
    const list = [st('k', 'Cawang', 'krl'), st('l', 'Cawang', 'lrt')]
    expect(pickStation(list, { name: 'Cawang', mode: 'lrt' })?.id).toBe('l')
    expect(pickStation(list, { name: 'Cawang', mode: 'krl' })?.id).toBe('k')
  })
  it('stasiun senama tanpa petunjuk moda dianggap ambigu, bukan ditebak', () => {
    const list = [st('k', 'Cawang', 'krl'), st('l', 'Cawang', 'lrt')]
    expect(pickStation(list, { name: 'Cawang' })).toBeNull()
  })
  it('petunjuk moda hanya preferensi: bila tak ada yang cocok, tetap memakai satu-satunya kandidat', () => {
    expect(pickStation([st('1', 'Bogor', 'commuter')], { name: 'Bogor', mode: 'krl' })?.id).toBe('1')
  })
  it('mencocokkan awalan nama bila unik (nama dengan nama sponsor)', () => {
    expect(pickStation([st('1', 'Bundaran HI Bank Jakarta', 'mrt')], { name: 'Bundaran HI' })?.id).toBe('1')
  })
  it('awalan yang ambigu atau tidak ada menghasilkan null', () => {
    expect(pickStation([st('1', 'Tanah Abang A', 'krl'), st('2', 'Tanah Abang B', 'krl')], { name: 'Tanah Abang' })).toBeNull()
    expect(pickStation([], { name: 'Depok' })).toBeNull()
    expect(pickStation([st('1', 'Bekasi Timur', 'krl')], { name: 'Timur' })).toBeNull() // bukan awalan
  })
})

describe('POPULAR_ROUTES', () => {
  it('hanya berisi nama dan pertanyaan: tanpa angka tarif/durasi/jam', () => {
    expect(JSON.stringify(POPULAR_ROUTES)).not.toMatch(/Rp|\d/)
  })
  it('id unik', () => {
    const ids = POPULAR_ROUTES.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
