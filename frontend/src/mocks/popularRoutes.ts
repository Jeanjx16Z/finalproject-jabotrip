import type { PopularRoute } from '../lib/popularRoutes'

/** Rute populer untuk mode data tiruan: memakai stasiun fiktif dari fixtures.ts. */
export const MOCK_POPULAR_ROUTES: PopularRoute[] = [
  { kind: 'search', id: 'm1', origin: { name: 'Contoh Alfa', mode: 'krl' }, destination: { name: 'Contoh Beta', mode: 'krl' } },
  { kind: 'search', id: 'm2', origin: { name: 'Contoh Beta', mode: 'krl' }, destination: { name: 'Contoh Gamma', mode: 'mrt' } },
  { kind: 'search', id: 'm3', origin: { name: 'Contoh Gamma', mode: 'mrt' }, destination: { name: 'Contoh Delta', mode: 'lrt' } },
  { kind: 'search', id: 'm4', origin: { name: 'Contoh Sepi', mode: 'krl' }, destination: { name: 'Contoh Alfa', mode: 'krl' } }, // menghasilkan "rute tidak ditemukan"
  { kind: 'search', id: 'm5', origin: { name: 'Stasiun Hantu' }, destination: { name: 'Contoh Alfa' } }, // tidak ada di data, harus tersembunyi
  { kind: 'chat', id: 'm6', title: 'Contoh Utara → Contoh Selatan', caption: 'Bus contoh · tanya chatbot', question: 'Bagaimana naik bus contoh dari Utara ke Selatan?' },
]
