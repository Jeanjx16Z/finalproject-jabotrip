import { describe, expect, it } from 'vitest'

import { ApiError } from './errors'
import { parseApiErrorBody, parseRoutesResponse, parseServerMessage, parseStations } from './guards'

const step = { from: 'A', to: 'B', mode: 'krl', line: 'J1', duration_min: 10 }
const route = {
  labels: ['tercepat'],
  modes: ['krl'],
  depart_at: '07:30',
  arrive_at: '07:40',
  duration_min: 10,
  transfers: 0,
  fare_idr: 1000,
  is_estimate: true,
  steps: [step],
}

describe('parseStations', () => {
  it('menerima daftar stasiun valid, termasuk daftar kosong', () => {
    expect(parseStations([{ id: 'a', name: 'A', mode: 'krl', lines: ['J1'] }])).toHaveLength(1)
    expect(parseStations([])).toEqual([])
  })
  it.each([[null], [{}], ['x'], [[{ id: 'a' }]], [[{ id: 1, name: 'A', mode: 'krl', lines: [] }]]])(
    'menolak bentuk yang salah: %j',
    (bad) => {
      expect(() => parseStations(bad)).toThrow(ApiError)
    },
  )
})

describe('parseRoutesResponse', () => {
  it('menerima rute valid', () => {
    expect(parseRoutesResponse({ routes: [route] }).routes[0]?.steps).toHaveLength(1)
  })
  it('menerima label kosong', () => {
    expect(parseRoutesResponse({ routes: [{ ...route, labels: [] }] }).routes[0]?.labels).toEqual([])
  })
  it('membuang label yang tidak dikenal tanpa menolak seluruh hasil', () => {
    const r = parseRoutesResponse({ routes: [{ ...route, labels: ['tercepat', 'baru_dari_server'] }] })
    expect(r.routes[0]?.labels).toEqual(['tercepat'])
  })
  it.each([
    ['tanpa routes', {}],
    ['field hilang', { routes: [{ ...route, fare_idr: undefined }] }],
    ['angka berupa string', { routes: [{ ...route, duration_min: '10' }] }],
    ['NaN/Infinity', { routes: [{ ...route, duration_min: Infinity }] }],
    ['langkah rusak', { routes: [{ ...route, steps: [{ from: 'A' }] }] }],
  ])('menolak: %s', (_name, bad) => {
    expect(() => parseRoutesResponse(bad)).toThrow(ApiError)
  })
})

describe('parseApiErrorBody', () => {
  it('memetakan kode yang dikenal', () => {
    const e = parseApiErrorBody({ error: { code: 'NO_ROUTE', message: 'x' } }, 404)
    expect(e.code).toBe('NO_ROUTE')
    expect(e.status).toBe(404)
  })
  it('kode tak dikenal menjadi INTERNAL', () => {
    expect(parseApiErrorBody({ error: { code: 'ANEH', message: 'x' } }, 400).code).toBe('INTERNAL')
  })
  it('body bukan format kontrak menjadi INTERNAL', () => {
    expect(parseApiErrorBody(null, 502).code).toBe('INTERNAL')
    expect(parseApiErrorBody({ detail: 'x' }, 500).code).toBe('INTERNAL')
  })
})

describe('parseServerMessage', () => {
  const ok = (m: unknown) => parseServerMessage(JSON.stringify(m))

  it('mengenali kelima tipe pesan', () => {
    expect(ok({ type: 'status', stage: 'routing' })).toEqual({ type: 'status', stage: 'routing' })
    expect(ok({ type: 'token', content: 'hai' })).toEqual({ type: 'token', content: 'hai' })
    expect(ok({ type: 'done' })).toEqual({ type: 'done' })
    expect(ok({ type: 'error', code: 'INTERNAL', message: 'x' })).toEqual({ type: 'error', code: 'INTERNAL', message: 'x' })
    expect(ok({ type: 'sources', sources: [{ title: 't', url: 'https://a.id', origin: 'web' }] })).not.toBeNull()
  })
  it('mengembalikan null untuk data tak valid, tanpa melempar error', () => {
    expect(parseServerMessage('bukan json')).toBeNull()
    expect(parseServerMessage('[1,2]')).toBeNull()
    expect(parseServerMessage(new ArrayBuffer(2))).toBeNull()
    expect(ok({ type: 'tidak_dikenal' })).toBeNull()
    expect(ok({ type: 'status', stage: 'meretas' })).toBeNull()
    expect(ok({ type: 'token', content: 5 })).toBeNull()
    expect(ok({ type: 'error', code: 'ANEH', message: 'x' })).toBeNull()
    expect(ok({ type: 'sources', sources: [{ title: 't' }] })).toBeNull()
    expect(ok({ type: 'sources', sources: [{ title: 't', url: 'u', origin: 'lain' }] })).toBeNull()
  })

  it.each([
    ['tanpa snippet', { title: 't', url: 'https://a.id', origin: 'web' }],
    ['dengan snippet ekstra (diabaikan)', { title: 't', url: 'https://a.id', origin: 'web', snippet: 's' }],
    ['dengan url kosong', { title: 'Mesin rute Jabotrip', url: '', origin: 'graph' }],
  ])('menerima sumber %s', (_name, source) => {
    const msg = parseServerMessage(JSON.stringify({ type: 'sources', sources: [source] }))
    const { title, url, origin } = source
    expect(msg).toEqual({ type: 'sources', sources: [{ title, url, origin }] })
  })
})
