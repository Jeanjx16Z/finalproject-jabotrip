import { ROUTE_LABELS, type RouteLabel } from '../api/types'

/** "Rp 3.000": format rupiah Indonesia, tanpa desimal. */
export function formatRupiah(amount: number): string {
  return `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(amount))}`
}

const MODE_NAMES: Record<string, string> = {
  krl: 'KRL',
  mrt: 'MRT',
  lrt: 'LRT',
  transjakarta: 'TransJakarta',
}

/** Nama moda untuk ditampilkan. Moda baru dari server tetap tampil apa adanya (huruf besar). */
export function modeLabel(mode: string): string {
  return MODE_NAMES[mode.toLowerCase()] ?? mode.toUpperCase()
}

const LABEL_TEXT: Record<RouteLabel, string> = {
  tercepat: 'Tercepat',
  termurah: 'Termurah',
  transit_minimum: 'Paling sedikit transit',
}

export function routeLabelText(label: RouteLabel): string {
  return LABEL_TEXT[label]
}

export const isRouteLabel = (v: string): v is RouteLabel => (ROUTE_LABELS as readonly string[]).includes(v)

/** Jam sekarang dalam format "HH:MM" (zona waktu perangkat). */
export function nowHHMM(date = new Date()): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/
export const isValidHHMM = (v: string) => HHMM.test(v)

/**
 * Berapa hari setelah hari berangkat perjalanan tiba. Kontrak tidak punya tanggal,
 * jadi diturunkan dari jam berangkat + durasi (0 = hari yang sama).
 */
export function arrivalDayOffset(departAt: string, durationMin: number): number {
  const [h = 0, m = 0] = departAt.split(':').map(Number)
  return Math.floor((h * 60 + m + durationMin) / 1440)
}

export function formatTransfers(n: number): string {
  return `${n} transit`
}
