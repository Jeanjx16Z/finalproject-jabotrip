import { delay, http, HttpResponse, ws } from 'msw'

import { CHAT_MAX_LENGTH, type RouteMode } from '../api/types'
import { buildRoutes, CHAT_ANSWER_CHUNKS, isValidTime, STATIONS } from './fixtures'

/** Jeda buatan supaya state loading terlihat saat pengembangan; 0 saat test. */
const latency = (ms: number) => delay(import.meta.env.MODE === 'test' ? 0 : ms)

const errorBody = (code: string, message: string, status: number) =>
  HttpResponse.json({ error: { code, message } }, { status })

const MODES: RouteMode[] = ['all', 'krl', 'mrt_lrt']

export const restHandlers = [
  http.get('/api/health', async () => {
    await latency(150)
    return HttpResponse.json({ status: 'ok', llm_configured: true, exa_configured: true, index_ready: true })
  }),

  http.get('/api/stations', async ({ request }) => {
    await latency(150)
    const q = (new URL(request.url).searchParams.get('q') ?? '').trim().toLowerCase()
    return HttpResponse.json(STATIONS.filter((s) => s.name.toLowerCase().includes(q)))
  }),

  http.post('/api/routes', async ({ request }) => {
    await latency(500)
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const { origin_id, destination_id, depart_at, mode } = body ?? {}

    if (typeof origin_id !== 'string' || typeof destination_id !== 'string' || typeof depart_at !== 'string' || !isValidTime(depart_at)) {
      return errorBody('INPUT_INVALID', 'Input tidak valid', 422)
    }
    if (typeof mode !== 'string' || !MODES.includes(mode as RouteMode)) {
      return errorBody('MODE_NOT_SUPPORTED', 'Moda tidak didukung', 422)
    }
    const origin = STATIONS.find((s) => s.id === origin_id)
    const dest = STATIONS.find((s) => s.id === destination_id)
    if (!origin || !dest) return errorBody('STATION_NOT_FOUND', 'Stasiun tidak ditemukan', 404)
    if (origin.id === dest.id) return errorBody('INPUT_INVALID', 'Asal dan tujuan sama', 422)

    for (const s of [origin, dest]) {
      if (s.id === 'mock-galat') return errorBody('INTERNAL', 'Kesalahan tiruan', 500)
      if (s.id === 'mock-batas') return errorBody('RATE_LIMITED', 'Terlalu banyak permintaan', 429)
      if (s.id === 'mock-sepi') return errorBody('NO_ROUTE', 'Tidak ada rute', 404)
    }

    const routes = buildRoutes(origin, dest, depart_at, mode as RouteMode)
    return routes.length ? HttpResponse.json({ routes }) : errorBody('NO_ROUTE', 'Tidak ada rute', 404)
  }),
]

// ───────── WebSocket /ws/chat ─────────
const chat = ws.link('*/ws/chat')
const pause = (ms: number) => new Promise((r) => setTimeout(r, import.meta.env.MODE === 'test' ? 0 : ms))
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const wsHandlers = [
  chat.addEventListener('connection', ({ client }) => {
    const send = (msg: unknown) => client.send(JSON.stringify(msg))

    client.addEventListener('message', async (event) => {
      let msg: Record<string, unknown> | null = null
      try {
        msg = JSON.parse(String(event.data))
      } catch {
        /* ditangani di bawah sebagai INPUT_INVALID */
      }
      const content = msg?.content
      if (
        !msg ||
        msg.type !== 'message' ||
        typeof msg.session_id !== 'string' ||
        !UUID.test(msg.session_id) ||
        typeof content !== 'string' ||
        content.trim() === '' ||
        content.length > CHAT_MAX_LENGTH
      ) {
        return send({ type: 'error', code: 'INPUT_INVALID', message: 'Pesan tidak valid' })
      }

      // Perintah khusus hanya untuk menguji tampilan error
      if (content === '/error') return send({ type: 'error', code: 'LLM_NOT_CONFIGURED', message: 'API key belum diisi.' })
      if (content === '/ratelimit') return send({ type: 'error', code: 'RATE_LIMITED', message: 'Terlalu banyak pesan.' })
      if (content === '/internal') return send({ type: 'error', code: 'INTERNAL', message: 'Kesalahan tiruan.' })

      send({ type: 'status', stage: 'thinking' })
      await pause(400)
      if (/rute/i.test(content)) {
        send({ type: 'status', stage: 'routing' })
        await pause(400)
      }
      for (const chunk of CHAT_ANSWER_CHUNKS) {
        send({ type: 'token', content: chunk })
        await pause(60)
      }
      send({
        type: 'sources',
        sources: [{ title: 'Sumber contoh', url: 'https://example.com', snippet: 'Cuplikan tiruan.', origin: 'dokumen' }],
      })
      send({ type: 'done' })
    })
  }),
]

export const handlers = [...restHandlers, ...wsHandlers]
