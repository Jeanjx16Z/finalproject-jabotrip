import { delay, http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { setupMockServer } from '../test/mockServer'
import { ApiError, fetchStations, searchRoutes, userMessage } from './client'
import { API_ERROR_CODES, CHAT_ERROR_CODES, type RouteRequest } from './types'

const server = setupMockServer()

const req: RouteRequest = { origin_id: 'mock-alfa', destination_id: 'mock-beta', depart_at: '07:30', mode: 'all' }

afterEach(() => vi.useRealTimers())

describe('fetchStations', () => {
  it('mengirim query ter-encode dan memvalidasi hasil', async () => {
    let url = ''
    server.use(
      http.get('/api/stations', ({ request }) => {
        url = request.url
        return HttpResponse.json([])
      }),
    )
    await expect(fetchStations('  Tanah Abang & Co ')).resolves.toEqual([])
    expect(url).toContain('q=Tanah%20Abang%20%26%20Co')
  })

  it('INVALID_RESPONSE bila server mengirim bentuk yang salah', async () => {
    server.use(http.get('/api/stations', () => HttpResponse.json({ oops: true })))
    await expect(fetchStations('a')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })
})

describe('searchRoutes', () => {
  it('berhasil dengan data mock', async () => {
    const res = await searchRoutes(req)
    expect(res.routes.length).toBeGreaterThan(0)
  })

  it('mengirim POST JSON sesuai kontrak', async () => {
    let received: unknown
    let contentType: string | null = null
    server.use(
      http.post('/api/routes', async ({ request }) => {
        received = await request.json()
        contentType = request.headers.get('content-type')
        return HttpResponse.json({ routes: [] })
      }),
    )
    await searchRoutes(req)
    expect(received).toEqual(req)
    expect(contentType).toBe('application/json')
  })

  it('error kontrak menjadi ApiError dengan kode dan status', async () => {
    await expect(searchRoutes({ ...req, destination_id: 'mock-sepi' })).rejects.toMatchObject({
      name: 'ApiError',
      code: 'NO_ROUTE',
      status: 404,
    })
  })

  it('kegagalan jaringan menjadi NETWORK', async () => {
    server.use(http.post('/api/routes', () => HttpResponse.error()))
    await expect(searchRoutes(req)).rejects.toMatchObject({ code: 'NETWORK' })
  })

  it('respons sukses yang bukan JSON menjadi INVALID_RESPONSE', async () => {
    server.use(http.post('/api/routes', () => new HttpResponse('<html>', { status: 200 })))
    await expect(searchRoutes(req)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it('error HTTP tanpa body kontrak (mis. 502 dari proxy) menjadi INTERNAL', async () => {
    server.use(http.post('/api/routes', () => new HttpResponse('Bad Gateway', { status: 502 })))
    await expect(searchRoutes(req)).rejects.toMatchObject({ code: 'INTERNAL', status: 502 })
  })

  it('abort dari pemanggil dilempar sebagai AbortError, bukan ApiError', async () => {
    server.use(http.post('/api/routes', async () => {
      await delay('infinite')
      return HttpResponse.json({ routes: [] })
    }))
    const controller = new AbortController()
    const pending = searchRoutes(req, controller.signal)
    controller.abort()
    const err = await pending.catch((e: unknown) => e)
    expect(err).not.toBeInstanceOf(ApiError)
    expect((err as Error).name).toBe('AbortError')
  })

  it('timeout menjadi TIMEOUT setelah 10 detik', async () => {
    vi.useFakeTimers()
    // fetch yang tak pernah selesai kecuali dibatalkan
    vi.stubGlobal('fetch', (_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      }),
    )
    const pending = searchRoutes(req).catch((e: unknown) => e)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(await pending).toMatchObject({ code: 'TIMEOUT' })
    vi.unstubAllGlobals()
  })
})

describe('userMessage', () => {
  it('tersedia teks Indonesia untuk setiap kode error', () => {
    for (const code of [...API_ERROR_CODES, ...CHAT_ERROR_CODES, 'NETWORK', 'TIMEOUT', 'INVALID_RESPONSE'] as const) {
      expect(userMessage(code).length).toBeGreaterThan(10)
    }
  })
})
