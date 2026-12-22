import { useEffect, useState } from 'react'

import { fetchStations } from '../api/client'
import type { Station } from '../api/types'
import { pickStation, POPULAR_ROUTES, type PlaceRef, type PopularRoute } from '../lib/popularRoutes'

export type ResolvedPopularRoute =
  | { kind: 'search'; id: string; origin: Station; destination: Station }
  | { kind: 'chat'; id: string; title: string; caption: string; question: string }

const CONCURRENCY = 4

async function loadDefaultList(): Promise<PopularRoute[]> {
  // Cabang ini dibuang saat build produksi, sehingga data tiruan tidak ikut terkirim
  if (import.meta.env.VITE_USE_MOCK === 'true') return (await import('../mocks/popularRoutes')).MOCK_POPULAR_ROUTES
  return POPULAR_ROUTES
}

/**
 * Cocokkan nama pada daftar rute populer dengan stasiun dari API. Rute yang stasiunnya tidak
 * ditemukan (atau ambigu) disembunyikan. Rute chat hanya tampil bila ada minimal satu rute pencarian.
 * Kegagalan jaringan menyembunyikan seluruh bagian ini tanpa error: ini fitur pelengkap.
 */
export function usePopularRoutes(routes?: PopularRoute[]): ResolvedPopularRoute[] {
  const [resolved, setResolved] = useState<ResolvedPopularRoute[]>([])

  useEffect(() => {
    const controller = new AbortController()
    const cache = new Map<string, Promise<Station | null>>()

    const resolve = (ref: PlaceRef) => {
      const key = `${ref.name.toLowerCase()}|${ref.mode ?? ''}`
      let hit = cache.get(key)
      if (!hit) {
        hit = fetchStations(ref.name, controller.signal).then((list) => pickStation(list, ref))
        cache.set(key, hit)
      }
      return hit
    }

    async function run() {
      const list = routes ?? (await loadDefaultList())
      const out: Array<ResolvedPopularRoute | null> = new Array(list.length).fill(null)
      let next = 0
      // Beberapa pekerja paralel (dibatasi) agar tidak membanjiri server saat halaman dibuka
      const worker = async () => {
        while (next < list.length) {
          const i = next++
          const item = list[i]
          if (!item) continue
          if (item.kind === 'chat') {
            out[i] = item
            continue
          }
          const [origin, destination] = await Promise.all([resolve(item.origin), resolve(item.destination)])
          if (origin && destination && origin.id !== destination.id) {
            out[i] = { kind: 'search', id: item.id, origin, destination }
          }
        }
      }
      await Promise.all(Array.from({ length: CONCURRENCY }, worker))
      const items = out.filter((x): x is ResolvedPopularRoute => x !== null)
      return items.some((x) => x.kind === 'search') ? items : []
    }

    run()
      .then((items) => {
        if (!controller.signal.aborted) setResolved(items)
      })
      .catch(() => {
        // Gagal (jaringan, rate limit, data rusak): sembunyikan bagian ini saja
      })
    return () => controller.abort()
  }, [routes])

  return resolved
}
