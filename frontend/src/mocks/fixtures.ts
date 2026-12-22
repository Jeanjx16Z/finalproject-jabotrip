/**
 * DATA TIRUAN untuk pengembangan UI. Seluruh nama stasiun, jalur, durasi, dan tarif di sini FIKTIF
 * dan tidak boleh dianggap fakta. Data rute dan tarif asli hanya berasal dari backend.
 *
 * Skenario uji lewat pilihan stasiun:
 *   mock-sepi   → NO_ROUTE (404)
 *   mock-galat  → INTERNAL (500)
 *   mock-batas  → RATE_LIMITED (429)
 * Skenario uji chat lewat isi pesan: /error, /ratelimit, /internal.
 */
import type { Route, RouteMode, Station } from '../api/types'

export const STATIONS: Station[] = [
  { id: 'mock-alfa', name: 'Contoh Alfa', mode: 'krl', lines: ['Jalur Contoh 1'] },
  { id: 'mock-beta', name: 'Contoh Beta', mode: 'krl', lines: ['Jalur Contoh 1', 'Jalur Contoh 2'] },
  { id: 'mock-gamma', name: 'Contoh Gamma', mode: 'mrt', lines: ['Jalur Contoh 3'] },
  { id: 'mock-delta', name: 'Contoh Delta', mode: 'lrt', lines: ['Jalur Contoh 4'] },
  // Stasiun senama di moda berbeda, untuk menguji pembeda moda pada autocomplete
  { id: 'mock-alfa-mrt', name: 'Contoh Alfa', mode: 'mrt', lines: ['Jalur Contoh 3'] },
  { id: 'mock-sepi', name: 'Contoh Sepi', mode: 'krl', lines: ['Jalur Contoh 1'] },
  { id: 'mock-galat', name: 'Contoh Galat', mode: 'krl', lines: ['Jalur Contoh 1'] },
  { id: 'mock-batas', name: 'Contoh Dibatasi', mode: 'krl', lines: ['Jalur Contoh 1'] },
]

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

export const isValidTime = (t: string) => HHMM.test(t)

/** Tambah menit ke "HH:MM"; melewati tengah malam kembali ke 00:xx. */
export function addMinutes(time: string, minutes: number): string {
  const [h = 0, m = 0] = time.split(':').map(Number)
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

const matchesMode = (modes: string[], filter: RouteMode) =>
  filter === 'all' ||
  (filter === 'krl' && modes.every((m) => m === 'krl')) ||
  (filter === 'mrt_lrt' && modes.every((m) => m === 'mrt' || m === 'lrt'))

/** Susun beberapa alternatif rute fiktif. Pola label sengaja bervariasi agar semua tampilan teruji. */
export function buildRoutes(origin: Station, dest: Station, departAt: string, filter: RouteMode): Route[] {
  const single = origin.mode === dest.mode
  const make = (
    labels: Route['labels'],
    parts: Array<{ mode: string; line: string; min: number }>,
    fare: number,
  ): Route => {
    const duration = parts.reduce((sum, p) => sum + p.min, 0)
    const names = [origin.name, ...(parts.length > 1 ? ['Transit Contoh'] : []), dest.name]
    return {
      labels,
      modes: [...new Set(parts.map((p) => p.mode))],
      depart_at: departAt,
      arrive_at: addMinutes(departAt, duration),
      duration_min: duration,
      transfers: parts.length - 1,
      fare_idr: fare,
      is_estimate: true,
      steps: parts.map((p, i) => ({
        from: names[i] ?? origin.name,
        to: names[i + 1] ?? dest.name,
        mode: p.mode,
        line: p.line,
        duration_min: p.min,
      })),
    }
  }

  const routes: Route[] = single
    ? [
        make(['tercepat', 'transit_minimum'], [{ mode: origin.mode, line: 'Jalur Contoh 1', min: 30 }], 3000),
        make(['termurah'], [{ mode: origin.mode, line: 'Jalur Contoh 2', min: 45 }], 2000),
      ]
    : [
        make(['tercepat'], [
          { mode: origin.mode, line: 'Jalur Contoh 1', min: 18 },
          { mode: dest.mode, line: 'Jalur Contoh 3', min: 17 },
        ], 5000),
        make(['termurah', 'transit_minimum'], [
          { mode: origin.mode, line: 'Jalur Contoh 2', min: 25 },
          { mode: dest.mode, line: 'Jalur Contoh 4', min: 30 },
        ], 3000),
        make([], [
          { mode: origin.mode, line: 'Jalur Contoh 1', min: 20 },
          { mode: 'krl', line: 'Jalur Contoh 2', min: 15 },
          { mode: dest.mode, line: 'Jalur Contoh 3', min: 25 },
        ], 4000),
      ]

  return routes.filter((r) => matchesMode(r.modes, filter))
}

/** Jawaban chat tiruan dalam markdown, dipecah menjadi potongan token. */
export const CHAT_ANSWER_CHUNKS = [
  'Ini jawaban **tiruan** dari server contoh. ',
  'Data rute dan tarif di sini bukan data nyata.\n\n',
  '- Poin pertama\n',
  '- Poin kedua\n\n',
  'Sumber: [Sumber contoh](https://example.com).',
]
