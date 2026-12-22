import { afterAll, afterEach, beforeAll } from 'vitest'

import { server } from '../mocks/node'

/**
 * Jalankan server tiruan MSW (REST + WebSocket) untuk satu berkas test.
 * fetch bawaan Node menolak URL relatif, jadi diarahkan ke origin jsdom seperti di browser.
 */
export function setupMockServer() {
  const nativeFetch = globalThis.fetch

  beforeAll(() => {
    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) =>
      nativeFetch(typeof input === 'string' && input.startsWith('/') ? new URL(input, location.origin) : input, init)) as typeof fetch
    server.listen({ onUnhandledFrame: 'error' })
  })
  afterEach(() => server.resetHandlers())
  afterAll(() => {
    server.close()
    globalThis.fetch = nativeFetch
  })
  return server
}
