/**
 * Saran rute komuter. Hanya PASANGAN NAMA yang disimpan di sini: id stasiun, moda, dan jalur
 * diambil dari API saat halaman dibuka. Tidak ada tarif, durasi, atau klaim rute di berkas ini.
 */
import type { Station } from '../api/types'

export interface PlaceRef {
  /** Nama stasiun, dicocokkan dengan hasil /api/stations */
  name: string
  /** Petunjuk moda untuk membedakan stasiun senama (mis. "krl"). Hanya preferensi. */
  mode?: string
}

export type PopularRoute =
  | { kind: 'search'; id: string; origin: PlaceRef; destination: PlaceRef }
  | { kind: 'chat'; id: string; title: string; caption: string; question: string }

export const POPULAR_ROUTES: PopularRoute[] = [
  { kind: 'search', id: 'lebak-bulus-bundaran-hi', origin: { name: 'Lebak Bulus', mode: 'mrt' }, destination: { name: 'Bundaran HI', mode: 'mrt' } },
  { kind: 'search', id: 'blok-m-bundaran-hi', origin: { name: 'Blok M', mode: 'mrt' }, destination: { name: 'Bundaran HI', mode: 'mrt' } },
  { kind: 'search', id: 'fatmawati-dukuh-atas', origin: { name: 'Fatmawati', mode: 'mrt' }, destination: { name: 'Dukuh Atas', mode: 'mrt' } },
  { kind: 'search', id: 'lebak-bulus-blok-m', origin: { name: 'Lebak Bulus', mode: 'mrt' }, destination: { name: 'Blok M', mode: 'mrt' } },
  { kind: 'search', id: 'senayan-bundaran-hi', origin: { name: 'Senayan', mode: 'mrt' }, destination: { name: 'Bundaran HI', mode: 'mrt' } },
  { kind: 'search', id: 'kelapa-gading-manggarai', origin: { name: 'Kelapa Gading', mode: 'lrt' }, destination: { name: 'Manggarai', mode: 'lrt' } },
  { kind: 'search', id: 'velodrome-kelapa-gading', origin: { name: 'Velodrome', mode: 'lrt' }, destination: { name: 'Kelapa Gading', mode: 'lrt' } },
  {
    kind: 'chat',
    id: 'blok-m-jakarta-kota',
    title: 'Blok M → Jakarta Kota',
    caption: 'TransJakarta · tanya chatbot',
    question: 'Bagaimana naik TransJakarta dari Blok M ke Jakarta Kota?',
  },
]

const norm = (s: string) => s.trim().toLowerCase()

/**
 * Pilih satu stasiun untuk sebuah nama dari hasil pencarian API, atau null bila tidak yakin.
 * Aturan: kecocokan nama persis diutamakan, lalu awalan nama (mis. "Bundaran HI" cocok dengan
 * "Bundaran HI Bank Jakarta"). Petunjuk moda hanya menyaring bila ada kandidat bermoda itu.
 * Bila masih ambigu, hasilnya null: lebih baik tidak menampilkan saran daripada menebak stasiun.
 */
export function pickStation(candidates: Station[], ref: PlaceRef): Station | null {
  const want = norm(ref.name)
  const byMode = (list: Station[]) => {
    const preferred = ref.mode ? list.filter((s) => norm(s.mode) === norm(ref.mode!)) : []
    return preferred.length > 0 ? preferred : list
  }
  const exact = byMode(candidates.filter((s) => norm(s.name) === want))
  if (exact.length === 1) return exact[0] ?? null
  if (exact.length > 1) return null
  const prefix = byMode(candidates.filter((s) => norm(s.name).startsWith(want)))
  return prefix.length === 1 ? (prefix[0] ?? null) : null
}
