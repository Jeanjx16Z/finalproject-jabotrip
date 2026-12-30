import { useId, useState } from 'react'

import type { Station } from '../api/types'
import { useStationSearch } from '../hooks/useStationSearch'
import { modeLabel } from '../lib/format'

export interface StationFieldValue {
  text: string
  /** Stasiun yang dipilih dari daftar saran. null = belum dipilih (teks bebas belum valid). */
  station: Station | null
}

interface Props {
  label: string
  value: StationFieldValue
  onChange: (value: StationFieldValue) => void
  /** Batasi saran ke satu moda. 'all' menampilkan semuanya. */
  mode?: string
  error?: string
}

/**
 * Combobox ARIA 1.2: ketik untuk mencari, panah atas/bawah untuk memilih, Enter untuk menetapkan,
 * Escape untuk menutup. Hanya stasiun dari server yang bisa dipilih, karena API butuh id stasiun.
 */
export function StationCombobox({ label, value, onChange, error, mode = 'all' }: Props) {
  const id = useId()
  const listId = `${id}-list`
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  // Saat stasiun sudah dipilih, tidak perlu mencari lagi
  const search = useStationSearch(value.text, open && value.station === null)
  // Server mengembalikan semua yang cocok, jadi penyaringan moda cukup di klien
  const stations = mode === 'all' ? search.stations : search.stations.filter((s) => s.mode === mode)
  const modeName = mode === 'all' ? '' : ` ${modeLabel(mode)}`
  const showPopup = open && value.station === null && search.status !== 'idle'

  function select(station: Station) {
    onChange({ text: station.name, station })
    setOpen(false)
    setActive(-1)
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const count = stations.length
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      if (count > 0) setActive((i) => (i + 1) % count)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (count > 0) setActive((i) => (i <= 0 ? count - 1 : i - 1))
    } else if (e.key === 'Enter' && open && active >= 0) {
      const chosen = stations[active]
      if (chosen) {
        e.preventDefault() // jangan kirim form; Enter di sini berarti memilih saran
        select(chosen)
      }
    } else if (e.key === 'Escape' && open) {
      e.preventDefault()
      setOpen(false)
    }
  }

  const describedBy = [error ? errorId : null, value.station ? hintId : null].filter(Boolean).join(' ') || undefined

  return (
    <div className="relative">
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-muted">
        {label}
      </label>
      <input
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={showPopup}
        aria-controls={listId}
        aria-activedescendant={showPopup && active >= 0 ? `${id}-opt-${active}` : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        value={value.text}
        placeholder={`Ketik nama stasiun${modeName}`}
        onChange={(e) => {
          // Mengubah teks membatalkan pilihan sebelumnya agar id yang terkirim selalu sesuai teks
          onChange({ text: e.target.value, station: null })
          setOpen(true)
          setActive(-1)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="w-full rounded-xl border border-line bg-bg px-3 py-3 text-base text-ink placeholder:text-muted/70"
      />

      {value.station && (
        <p id={hintId} className="mt-1 text-xs text-muted">
          {modeLabel(value.station.mode)}
          {value.station.lines.length > 0 && ` · ${value.station.lines.join(', ')}`}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-sm font-medium text-red-700 dark:text-red-300">
          {error}
        </p>
      )}

      {showPopup && (
        <div
          // mouseDown dicegah agar input tidak kehilangan fokus sebelum klik pilihan terproses
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-line bg-surface shadow-lg"
        >
          {search.status === 'loading' && (
            <p role="status" className="px-3 py-3 text-sm text-muted">
              Mencari stasiun…
            </p>
          )}
          {search.status === 'error' && (
            <p role="alert" className="px-3 py-3 text-sm text-red-700 dark:text-red-300">
              {search.message}
            </p>
          )}
          {search.status === 'ready' && stations.length === 0 && (
            <p role="status" className="px-3 py-3 text-sm text-muted">
              Stasiun{modeName} tidak ditemukan. Coba kata kunci lain.
            </p>
          )}
          {search.status === 'ready' && stations.length > 0 && (
            <ul id={listId} role="listbox" aria-label={`Saran ${label.toLowerCase()}`} className="max-h-64 overflow-y-auto">
              {stations.map((s, i) => (
                <li
                  key={s.id}
                  id={`${id}-opt-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onClick={() => select(s)}
                  onMouseEnter={() => setActive(i)}
                  className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2 ${i === active ? 'bg-accent-soft' : ''}`}
                >
                  <span className="font-medium">{s.name}</span>
                  <span className="shrink-0 text-xs text-muted">
                    {modeLabel(s.mode)}
                    {s.lines[0] && ` · ${s.lines[0]}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
