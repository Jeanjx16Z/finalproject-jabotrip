/** Memastikan data tiruan benar-benar mematuhi kontrak API, agar UI yang dibangun di atasnya tidak menyesatkan. */
import { describe, expect, it } from 'vitest'

import { fetchStations, searchRoutes } from '../api/client'
import { parseServerMessage } from '../api/guards'
import { CHAT_MAX_LENGTH, type ChatServerMessage, type RouteMode, type RouteRequest } from '../api/types'
import { setupMockServer } from '../test/mockServer'

setupMockServer()

const base: RouteRequest = { origin_id: 'mock-alfa', destination_id: 'mock-beta', depart_at: '07:30', mode: 'all' }
const search = (over: Partial<RouteRequest>) => searchRoutes({ ...base, ...over })

describe('mock REST', () => {
  it('stasiun difilter berdasarkan nama, tanpa membedakan huruf besar/kecil', async () => {
    const found = await fetchStations('ALFA')
    expect(found.map((s) => s.mode).sort()).toEqual(['krl', 'mrt']) // dua stasiun senama, beda moda
    expect(await fetchStations('tidak-ada')).toEqual([])
  })

  it('rute satu moda: label bervariasi dan tarif berlabel estimasi', async () => {
    const { routes } = await search({})
    expect(routes.flatMap((r) => r.labels)).toEqual(['tercepat', 'transit_minimum', 'termurah'])
    expect(routes.every((r) => r.is_estimate && r.transfers === 0)).toBe(true)
  })

  it('rute lintas moda: ada transit, dan satu rute tanpa label', async () => {
    const { routes } = await search({ destination_id: 'mock-gamma' })
    expect(routes.some((r) => r.transfers >= 1)).toBe(true)
    expect(routes.some((r) => r.labels.length === 0)).toBe(true)
    for (const r of routes) {
      expect(r.steps.reduce((n, s) => n + s.duration_min, 0)).toBe(r.duration_min)
      expect(r.steps.length).toBe(r.transfers + 1)
    }
  })

  it('jam tiba melewati tengah malam kembali ke 00:xx', async () => {
    const { routes } = await search({ depart_at: '23:50' })
    expect(routes[0]?.arrive_at).toBe('00:20')
  })

  it('filter moda: krl ke mrt tidak punya rute, mrt_lrt antar MRT/LRT punya', async () => {
    await expect(search({ destination_id: 'mock-gamma', mode: 'krl' })).rejects.toMatchObject({ code: 'NO_ROUTE' })
    const { routes } = await search({ origin_id: 'mock-gamma', destination_id: 'mock-delta', mode: 'mrt_lrt' })
    expect(routes.length).toBeGreaterThan(0)
  })

  it.each([
    ['STATION_NOT_FOUND', { origin_id: 'tidak-ada' }],
    ['NO_ROUTE', { destination_id: 'mock-sepi' }],
    ['RATE_LIMITED', { destination_id: 'mock-batas' }],
    ['INTERNAL', { origin_id: 'mock-galat' }],
    ['INPUT_INVALID', { destination_id: 'mock-alfa' }], // asal = tujuan
    ['INPUT_INVALID', { depart_at: '25:99' }],
    ['MODE_NOT_SUPPORTED', { mode: 'transjakarta' as RouteMode }],
  ])('skenario error %s', async (code, over) => {
    await expect(search(over)).rejects.toMatchObject({ code })
  })
})

/** Kirim satu pesan ke /ws/chat tiruan lalu kumpulkan balasan sampai `done` atau `error`. */
function chat(payload: unknown): Promise<ChatServerMessage[]> {
  return new Promise((resolve, reject) => {
    const sock = new WebSocket(`ws://${location.host}/ws/chat`)
    const received: ChatServerMessage[] = []
    const timer = setTimeout(() => reject(new Error('Timeout menunggu balasan chat')), 3000)
    sock.onopen = () => sock.send(typeof payload === 'string' ? payload : JSON.stringify(payload))
    sock.onmessage = (e) => {
      const msg = parseServerMessage(e.data)
      if (!msg) return reject(new Error(`Pesan server tidak sesuai kontrak: ${String(e.data)}`))
      received.push(msg)
      if (msg.type === 'done' || msg.type === 'error') {
        clearTimeout(timer)
        sock.close()
        resolve(received)
      }
    }
    sock.onerror = () => reject(new Error('WebSocket error'))
  })
}

const SESSION = '3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b'
const msg = (content: string, session_id = SESSION) => ({ type: 'message', session_id, content })

describe('mock WebSocket /ws/chat', () => {
  it('mengikuti urutan kontrak: status*, token*, sources?, done', async () => {
    const types = (await chat(msg('halo'))).map((m) => m.type)
    expect(types[0]).toBe('status')
    expect(types.at(-1)).toBe('done')
    expect(types.filter((t) => t === 'token').length).toBeGreaterThan(1)
    // sources muncul setelah semua token dan sebelum done
    expect(types.lastIndexOf('token')).toBeLessThan(types.indexOf('sources'))
    expect(types.indexOf('sources')).toBeLessThan(types.indexOf('done'))
  })

  it('pertanyaan tentang rute menampilkan tahap routing', async () => {
    const stages = (await chat(msg('rute ke kota'))).filter((m) => m.type === 'status').map((m) => m.stage)
    expect(stages).toEqual(['thinking', 'routing'])
  })

  it.each([
    ['/error', 'LLM_NOT_CONFIGURED'],
    ['/ratelimit', 'RATE_LIMITED'],
    ['/internal', 'INTERNAL'],
  ])('perintah %s menghasilkan error %s dan mengakhiri giliran', async (cmd, code) => {
    expect(await chat(msg(cmd))).toEqual([expect.objectContaining({ type: 'error', code })])
  })

  it.each([
    ['pesan kosong', msg('   ')],
    ['pesan terlalu panjang', msg('x'.repeat(CHAT_MAX_LENGTH + 1))],
    ['session_id bukan uuid', msg('halo', 'bukan-uuid')],
    ['tipe salah', { type: 'ping' }],
    ['bukan JSON', 'bukan json'],
  ])('menolak %s dengan INPUT_INVALID', async (_n, payload) => {
    expect(await chat(payload)).toEqual([expect.objectContaining({ type: 'error', code: 'INPUT_INVALID' })])
  })

  it('menerima pesan tepat 1000 karakter', async () => {
    const out = await chat(msg('x'.repeat(CHAT_MAX_LENGTH)))
    expect(out.at(-1)?.type).toBe('done')
  })
})
