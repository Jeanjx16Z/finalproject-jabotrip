import { ApiError } from './errors'
import { parseApiErrorBody } from './guards'

const TIMEOUT_MS = 10_000

/**
 * Pembungkus fetch sama-origin (URL relatif, mis. "/api/...").
 * - Timeout manual: AbortSignal.any/timeout tidak konsisten di semua lingkungan uji.
 * - Abort dari pemanggil dilempar apa adanya (AbortError) agar bisa diabaikan oleh UI.
 * - Selain itu semua kegagalan menjadi ApiError dengan kode yang dikenal UI.
 */
export async function request<T>(
  path: string,
  parse: (data: unknown) => T,
  init: RequestInit & { signal?: AbortSignal } = {},
): Promise<T> {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, TIMEOUT_MS)
  const outer = init.signal
  const onOuterAbort = () => controller.abort()
  outer?.addEventListener('abort', onOuterAbort, { once: true })
  if (outer?.aborted) controller.abort()

  try {
    let res: Response
    try {
      res = await fetch(path, { ...init, signal: controller.signal })
    } catch (err) {
      if (timedOut) throw new ApiError('TIMEOUT', 'Permintaan melewati batas waktu')
      if (outer?.aborted) throw err
      throw new ApiError('NETWORK', 'Gagal menghubungi server')
    }

    if (!res.ok) {
      const body: unknown = await res.json().catch(() => null)
      throw parseApiErrorBody(body, res.status)
    }

    let data: unknown
    try {
      data = await res.json()
    } catch {
      throw new ApiError('INVALID_RESPONSE', 'Respons bukan JSON yang valid')
    }
    return parse(data)
  } finally {
    clearTimeout(timer)
    outer?.removeEventListener('abort', onOuterAbort)
  }
}
