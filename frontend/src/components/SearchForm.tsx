import { useState } from 'react'

import type { RouteRequest, Station } from '../api/types'
import { isValidHHMM, nowHHMM } from '../lib/format'
import { type ModeChoice, ModeTabs } from './ModeTabs'
import { StationCombobox, type StationFieldValue } from './StationCombobox'

interface Props {
  busy: boolean
  onSubmit: (request: RouteRequest, choice: ModeChoice, origin: Station, destination: Station) => void
  /** Stasiun awal, mis. dari rute populer. Ganti `key` komponen untuk menerapkan nilai baru. */
  onReset: () => void
  initial?: { origin: Station; destination: Station }
  /** Stasiun yang dipilih dari diagram jalur; nonce baru berarti pilihan baru. */
  pick?: { field: 'origin' | 'destination'; station: Station; nonce: number } | null
}

const EMPTY: StationFieldValue = { text: '', station: null }

interface FieldErrors {
  origin?: string
  destination?: string
  time?: string
}

export function SearchForm({ busy, onSubmit, onReset, initial, pick }: Props) {
  const [mode, setMode] = useState<ModeChoice>('all')
  const [origin, setOrigin] = useState<StationFieldValue>(() =>
    initial ? { text: initial.origin.name, station: initial.origin } : EMPTY,
  )
  const [destination, setDestination] = useState<StationFieldValue>(() =>
    initial ? { text: initial.destination.name, station: initial.destination } : EMPTY,
  )
  const [time, setTime] = useState(() => nowHHMM())
  const [errors, setErrors] = useState<FieldErrors>({})

  const [seenPick, setSeenPick] = useState(0)
  if (pick && pick.nonce !== seenPick) {
    setSeenPick(pick.nonce)
    const value = { text: pick.station.name, station: pick.station }
    if (pick.field === 'origin') setOrigin(value)
    else setDestination(value)
    // Stasiun dari moda lain: kembali ke tab Semua supaya pilihannya sah
    if (mode !== 'all' && mode !== pick.station.mode) setMode('all')
    setErrors({})
  }

  /** Ganti tab: stasiun terpilih dari moda lain dikosongkan agar tidak ikut terkirim. */
  function changeMode(next: ModeChoice) {
    setMode(next)
    const keep = (f: StationFieldValue) => (next !== 'all' && f.station && f.station.mode !== next ? EMPTY : f)
    setOrigin(keep)
    setDestination(keep)
    setErrors({})
  }

  function swap() {
    setOrigin(destination)
    setDestination(origin)
    setErrors({})
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const next: FieldErrors = {}
    if (!origin.station) next.origin = 'Pilih stasiun asal dari daftar saran.'
    if (!destination.station) next.destination = 'Pilih stasiun tujuan dari daftar saran.'
    if (origin.station && destination.station && origin.station.id === destination.station.id) {
      next.destination = 'Stasiun asal dan tujuan tidak boleh sama.'
    }
    if (!isValidHHMM(time)) next.time = 'Isi jam berangkat.'
    setErrors(next)
    if (next.origin || next.destination || next.time || !origin.station || !destination.station) return

    onSubmit(
      {
        origin_id: origin.station.id,
        destination_id: destination.station.id,
        depart_at: time,
        mode: mode === 'mrt' || mode === 'lrt' ? 'mrt_lrt' : mode,
      },
      mode,
      origin.station,
      destination.station,
    )
  }

  return (
    <form
      id="cari-rute" onSubmit={submit} noValidate aria-label="Cari rute" className="space-y-4 rounded-2xl border border-line bg-surface p-4 shadow-xl md:p-6">
      <ModeTabs value={mode} onChange={changeMode} />

      <div className="grid items-start gap-3 lg:grid-cols-[1fr_22rem]">
      <div className="grid items-start gap-3 md:grid-cols-[1fr_auto_1fr]">
        <StationCombobox mode={mode} label="Lokasi awal" value={origin} onChange={setOrigin} error={errors.origin} />
        <button
          type="button"
          onClick={swap}
          aria-label="Tukar lokasi awal dan tujuan"
          className="mx-auto grid size-10 place-items-center rounded-full border border-line bg-accent-soft text-link hover:border-primary md:mt-7"
        >
          <svg viewBox="0 0 24 24" className="size-5 md:rotate-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
          </svg>
        </button>
        <StationCombobox mode={mode} label="Lokasi tujuan" value={destination} onChange={setDestination} error={errors.destination} />
      </div>

      <div className="grid items-start gap-3 md:grid-cols-[8.5rem_1fr]">
        <div>
          <label htmlFor="depart-time" className="mb-1 block text-sm font-semibold text-muted">
            Jam berangkat
          </label>
          <input
            id="depart-time"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            aria-invalid={errors.time ? true : undefined}
            aria-describedby={errors.time ? 'depart-time-error' : undefined}
            className="w-full rounded-xl border border-line bg-bg px-3 py-3 text-base text-ink"
          />
          {errors.time && (
            <p id="depart-time-error" role="alert" className="mt-1 text-sm font-medium text-red-700 dark:text-red-300">
              {errors.time}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-cta md:mt-6 px-4 py-3 text-base font-bold text-on-cta transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
        >
          {busy ? 'Mencari rute…' : 'Cari Rute & Estimasi'}
        </button>
      </div>
      </div>
      <div className="flex justify-end">
        <button type="button" onClick={onReset} className="text-sm font-semibold text-link underline">
          Reset pencarian
        </button>
      </div>
    </form>
  )
}
