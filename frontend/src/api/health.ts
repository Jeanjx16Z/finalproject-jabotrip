import type { Health } from './types'

const TIMEOUT_MS = 5000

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

/** Ambil status server. URL relatif agar sama-origin lewat Nginx (atau proxy Vite saat dev). */
export async function fetchHealth(signal?: AbortSignal): Promise<Health> {
  // Timeout manual: AbortSignal.any/timeout tidak konsisten di semua lingkungan uji
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  signal?.addEventListener('abort', () => controller.abort(), { once: true })
  try {
    const res = await fetch('/api/health', { signal: controller.signal })
    if (!res.ok) throw new Error(`Health check gagal: HTTP ${res.status}`)
    const data: unknown = await res.json()
    if (!isHealth(data)) throw new Error('Respons health tidak sesuai kontrak')
    return data
  } finally {
    clearTimeout(timer)
  }
}
