import { useId, useState } from 'react'

import type { Route } from '../api/types'
import { arrivalDayOffset, formatRupiah, formatTransfers, isRouteLabel, modeLabel, routeLabelText } from '../lib/format'
import { ModeBadge } from './ModeBadge'
import { ModeLogo } from './ModeLogo'

const LINE_COLORS: Record<string, string> = { krl: 'bg-[#c92a27]', mrt: 'bg-[#1b3a8c]', lrt: 'bg-[#a35c00]' }
const dot = 'relative border-l-2 border-line py-1 pl-4 text-sm before:absolute before:top-2 before:-left-1.5 before:size-2.5 before:rounded-full before:bg-primary'

/** Semua teks dari server dirender sebagai teks biasa (React meng-escape otomatis). */
export function RouteCard({ route, saved, onToggleSave, onShow }: { route: Route; saved: boolean; onToggleSave: () => void; onShow: (route: Route) => void }) {
  const [open, setOpen] = useState(false)
  const detailId = useId()
  const dayOffset = arrivalDayOffset(route.depart_at, route.duration_min)

  const from = route.steps[0]?.from
  const to = route.steps.at(-1)?.to
  const mode = route.modes[0] ?? ''

  // Gabungkan ruas berurutan pada jalur yang sama menjadi satu langkah
  const legs = route.steps.reduce<Route['steps']>((list, s) => {
    const last = list.at(-1)
    if (last && last.mode === s.mode && last.line === s.line) {
      list[list.length - 1] = { ...last, to: s.to, duration_min: last.duration_min + s.duration_min }
    } else list.push(s)
    return list
  }, [])

  return (
    <li className="rise rounded-2xl border border-line bg-surface p-4 transition-shadow hover:border-primary hover:shadow-lg md:p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <ModeLogo mode={mode} size="size-13 shadow" />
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
              <ModeBadge key={m} mode={m} />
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
        <ol id={detailId} className="mt-3">
          <li className={dot}>
            Mulai di {from} pukul {route.depart_at}
          </li>
          {legs.map((s, i) => (
            <li key={i} className={dot}>
              <span className="font-semibold">{s.mode === 'transfer' || s.line.startsWith(modeLabel(s.mode)) ? s.line : `${modeLabel(s.mode)} ${s.line}`}</span>
              : {s.from} → {s.to} <span className="text-muted">({s.duration_min} mnt)</span>
            </li>
          ))}
          <li className={dot}>
            Tiba di {to} sekitar {route.arrive_at}
          </li>
        </ol>
      )}
      {from && to && (
        <div aria-hidden="true" className="mt-4">
          <div className="relative h-8">
            <span className="absolute inset-x-0 top-3 flex h-2 overflow-hidden rounded-full">
              {legs.map((s, i) => (
                <span
                  key={i}
                  data-leg={s.mode}
                  className={s.mode === 'transfer' ? 'border-y-4 border-dotted border-muted' : (LINE_COLORS[s.mode] ?? 'bg-primary')}
                  style={{ flexGrow: Math.max(s.duration_min, 1), flexBasis: 0 }}
                />
              ))}
            </span>
            <span className="vehicle absolute top-0 grid size-8 place-items-center rounded-full border-2 border-primary bg-surface">
              {mode === 'transjakarta' ? '🚌' : '🚆'}
            </span>
          </div>
          <div className="flex justify-between gap-4 text-xs text-muted">
            <span>{from}</span>
            <span className="text-right">{to}</span>
          </div>
        </div>
      )}
      <button
        type="button"
        aria-pressed={saved}
        onClick={onToggleSave}
        className="mt-3 rounded-full border border-line px-4 py-1.5 text-sm font-semibold hover:border-primary aria-pressed:border-amber-500 aria-pressed:text-amber-700 dark:aria-pressed:text-amber-300"
      >
        {saved ? '★ Tersimpan' : '☆ Simpan rute'}
      </button>
      <button type="button" onClick={() => onShow(route)} className="mt-3 ml-2 rounded-full border border-line px-4 py-1.5 text-sm font-semibold hover:border-primary">
        Lihat di diagram
      </button>
    </li>
  )
}
