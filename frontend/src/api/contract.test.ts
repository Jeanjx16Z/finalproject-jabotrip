import { afterEach, describe, expect, it, vi } from 'vitest'

import contract from '../../../docs/API_CONTRACT.md?raw'
import { searchRoutes } from './client'
import { parseRoutesResponse, parseServerMessage } from './guards'
import { API_ERROR_CODES, CHAT_ERROR_CODES, CHAT_STAGES, SOURCE_ORIGINS } from './types'

/** Test ini gagal bila docs/API_CONTRACT.md berubah tanpa diikuti tipe di frontend. */
const list = (pattern: RegExp) => contract.match(pattern)![1]!.split('|').sort()

describe('kontrak API v1', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('daftar nilai di tipe sama dengan dokumen kontrak', () => {
    const restLine = contract.split(/\r?\n/).find((l) => l.startsWith('Kode:'))!
    const restCodes = [...restLine.matchAll(/`([A-Z_]+)`/g)].map((m) => m[1]!)
    expect([...API_ERROR_CODES].sort()).toEqual(restCodes.sort())
    expect([...CHAT_ERROR_CODES].sort()).toEqual(list(/"code":"([A-Z_|]+)"/))
    expect([...CHAT_STAGES].sort()).toEqual(list(/"stage":"([a-z|]+)"/))
    expect([...SOURCE_ORIGINS].sort()).toEqual(list(/"origin":"([a-z|]+)"/))
  })

  it('setiap contoh pesan server di dokumen diterima', () => {
    const lines = contract.split(/\r?\n/).filter((l) => /^\{"type":/.test(l) && !l.includes('"message","session_id"'))
    expect(lines).toHaveLength(5)
    for (const line of lines) {
      // Ganti pilihan "a|b|c" dengan pilihan pertama agar menjadi pesan nyata
      const msg = line.replace(/"(stage|code|origin)":"([^"|]+)\|[^"]*"/g, '"$1":"$2"')
      expect(parseServerMessage(msg), line).not.toBeNull()
    }
  })

  it('contoh respons rute diterima setelah diisi satu pilihan', () => {
    const block = contract.split('Response:')[1]!.match(/```json\s*([\s\S]*?)```/)![1]!
    expect(parseRoutesResponse(JSON.parse(block)).routes).toHaveLength(1)
  })

  it('request rute hanya berisi field kontrak', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"routes":[]}'))
    vi.stubGlobal('fetch', fetchMock)
    await searchRoutes({ origin_id: 'a', destination_id: 'b', depart_at: '07:30', mode: 'all' })
    const [path, init] = fetchMock.mock.calls[0]!
    expect(path).toBe('/api/routes')
    expect(Object.keys(JSON.parse(init.body)).sort()).toEqual(['depart_at', 'destination_id', 'mode', 'origin_id'])
  })
})
