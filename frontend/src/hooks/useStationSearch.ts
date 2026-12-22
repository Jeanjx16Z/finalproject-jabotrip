import { useEffect, useState } from 'react'

import { fetchStations } from '../api/client'
import { ApiError, userMessage } from '../api/errors'
import type { Station } from '../api/types'

const MIN_CHARS = 2
const DEBOUNCE_MS = import.meta.env.MODE === 'test' ? 0 : 250

export type StationSearch =
  | { status: 'idle'; stations: [] }
  | { status: 'loading'; stations: [] }
  | { status: 'ready'; stations: Station[] }
  | { status: 'error'; stations: []; message: string }

type Settled = { query: string } & ({ ok: true; stations: Station[] } | { ok: false; message: string })

/**
 * Saran stasiun untuk autocomplete. Permintaan di-debounce, dan permintaan lama dibatalkan
 * agar hasil yang terlambat tidak menimpa hasil ketikan terbaru.
 */
export function useStationSearch(rawQuery: string, enabled: boolean): StationSearch {
  const query = rawQuery.trim()
  const active = enabled && query.length >= MIN_CHARS
  const [settled, setSettled] = useState<Settled | null>(null)

  useEffect(() => {
    if (!active) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      fetchStations(query, controller.signal)
        .then((stations) => setSettled({ query, ok: true, stations }))
        .catch((err: unknown) => {
          if (controller.signal.aborted) return
          const message = userMessage(err instanceof ApiError ? err.code : 'NETWORK')
          setSettled({ query, ok: false, message })
        })
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [active, query])

  if (!active) return { status: 'idle', stations: [] }
  // Hasil tersimpan milik ketikan lain berarti ketikan terbaru masih dimuat
  if (settled?.query !== query) return { status: 'loading', stations: [] }
  return settled.ok
    ? { status: 'ready', stations: settled.stations }
    : { status: 'error', stations: [], message: settled.message }
}
