import { ApiError } from './errors'
import { request } from './request'
import type { Health } from './types'

/** Pastikan JSON dari server benar-benar sesuai kontrak, bukan sekadar dipercaya. */
export function isHealth(value: unknown): value is Health {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    v.status === 'ok' &&
    typeof v.llm_configured === 'boolean' &&
    typeof v.exa_configured === 'boolean' &&
    typeof v.index_ready === 'boolean'
  )
}

/** GET /api/health. URL relatif agar sama-origin lewat Nginx (atau proxy Vite saat dev). */
export function fetchHealth(signal?: AbortSignal): Promise<Health> {
  return request(
    '/api/health',
    (data) => {
      if (!isHealth(data)) throw new ApiError('INVALID_RESPONSE', 'Respons health tidak sesuai kontrak')
      return data
    },
    { signal },
  )
}
