import { useId, useState } from 'react'

import type { Route } from '../api/types'
import { arrivalDayOffset, formatRupiah, formatTransfers, isRouteLabel, modeLabel, routeLabelText } from '../lib/format'

/** Semua teks dari server dirender sebagai teks biasa (React meng-escape otomatis). */
export function RouteCard({ route }: { route: Route }) {
  const [open, setOpen] = useState(false)
  const detailId = useId()
  const dayOffset = arrivalDayOffset(route.depart_at, route.duration_min)

  return (
    <li className="rounded-2xl border border-line bg-surface p-4 md:p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {route.labels.filter(isRouteLabel).map((l) => (
              <span key={l} className="rounded-md bg-primary px-2 py-0.5 text-xs font-bold text-on-primary">
                {routeLabelText(l)}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {route.modes.map((m) => (
              <span key={m} className="rounded-md bg-hero-to px-2 py-0.5 text-xs font-bold text-white">
                {modeLabel(m)}
              </span>
            ))}
          </div>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailId}
            onClick={() => setOpen((v) => !v)}
            className="text-sm font-semibold text-link hover:underline"
          >
            {open ? 'Sembunyikan detail langkah ▴' : 'Lihat detail langkah ▾'}
          </button>
        </div>

        <div className="md:text-center">
          <p className="text-xl font-bold">
            {route.depart_at} → {route.arrive_at}
            {dayOffset > 0 && (
              <>
                {' '}
                <span className="text-sm font-semibold text-muted">(+{dayOffset} hari)</span>
              </>
            )}
          </p>
          <p className="text-sm text-muted">
            {route.duration_min} mnt · {formatTransfers(route.transfers)}
          </p>
        </div>

        <div className="md:text-right">
          <p className="text-xl font-bold text-orange-700 dark:text-orange-300">{formatRupiah(route.fare_idr)}</p>
          <p className="text-sm text-muted">estimasi</p>
        </div>
      </div>

      {open && (
        <ol id={detailId} className="mt-4 space-y-2 border-t border-line pt-4">
          {route.steps.map((s, i) => (
            <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
              <span>
                <span className="font-semibold">
                  {modeLabel(s.mode)} {s.line}
                </span>
                : {s.from} → {s.to}
              </span>
              <span className="text-muted">{s.duration_min} mnt</span>
            </li>
          ))}
        </ol>
      )}
    </li>
  )
}
