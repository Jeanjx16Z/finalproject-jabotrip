import { useState } from 'react'

import type { Station } from '../api/types'

export type SavedRoute = { origin: Station; destination: Station }
const KEY = 'jt-fav'

const isStation = (s: unknown): s is Station => {
  const x = s as Partial<Station> | null
  return typeof x?.id === 'string' && typeof x.name === 'string' && typeof x.mode === 'string' && Array.isArray(x.lines)
}
export const sameRoute = (a: SavedRoute, b: SavedRoute) => a.origin.id === b.origin.id && a.destination.id === b.destination.id

/** Data dari localStorage bisa rusak atau diubah, jadi divalidasi dulu. */
function load(): SavedRoute[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(data) ? data.filter((r) => isStation(r?.origin) && isStation(r?.destination)) : []
  } catch {
    return []
  }
}

/** Rute favorit, hanya tersimpan di browser ini. */
export function useSavedRoutes() {
  const [saved, setSaved] = useState(load)

  function toggle(route: SavedRoute) {
    const next = saved.some((r) => sameRoute(r, route)) ? saved.filter((r) => !sameRoute(r, route)) : [...saved, route]
    setSaved(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // penyimpanan penuh atau diblokir: tetap berlaku sampai halaman ditutup
    }
  }

  return { saved, toggle }
}
