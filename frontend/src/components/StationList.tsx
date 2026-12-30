import { useEffect, useState } from 'react'

import { ApiError, fetchStations, userMessage } from '../api/client'
import type { Station } from '../api/types'
import { modeLabel } from '../lib/format'
import { ModeLogo } from './ModeLogo'

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; stations: Station[] }

/** Daftar stasiun yang bisa dicari di form. Isinya dari API, tidak ada nama yang ditulis tangan. */
export function StationList() {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetchStations('', controller.signal)
      .then((stations) => setState({ status: 'ready', stations }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setState({ status: 'error', message: userMessage(error instanceof ApiError ? error.code : 'NETWORK') })
      })
    return () => controller.abort()
  }, [attempt])

  const groups = new Map<string, Station[]>()
  for (const s of state.status === 'ready' ? state.stations : []) {
    groups.set(s.mode, [...(groups.get(s.mode) ?? []), s])
  }

  return (
    <section id="daftar-stasiun" aria-labelledby="stasiun-judul" className="mx-auto max-w-6xl px-4 py-10">
      <h2 id="stasiun-judul" className="text-2xl font-bold">
        Stasiun Tersedia
      </h2>
      <p className="mt-2 text-muted">Hanya stasiun di daftar ini yang bisa dipilih pada form pencarian rute.</p>

      {state.status === 'loading' && <p className="mt-4 text-muted">Memuat daftar stasiun…</p>}
      {state.status === 'error' && (
        <div className="mt-4">
          <p>{state.message}</p>
          <button
            type="button"
            onClick={() => {
              setState({ status: 'loading' })
              setAttempt((n) => n + 1)
            }}
            className="mt-2 font-semibold text-link underline"
          >
            Muat ulang daftar
          </button>
        </div>
      )}
      {state.status === 'ready' && groups.size === 0 && <p className="mt-4 text-muted">Belum ada data stasiun.</p>}

      <div className="mt-4 grid items-start gap-4 md:grid-cols-2">
        {[...groups].map(([mode, stations]) => (
          <div key={mode} className="rounded-2xl border border-line bg-surface p-5">
            {/* Daftar panjang dilipat agar halaman di HP tidak terlalu panjang */}
            <details open={stations.length <= 20}>
              <summary className="cursor-pointer">
                <h3 className="inline-flex items-center gap-2 align-middle font-bold">
                  <ModeLogo mode={mode} size="size-7" />
                  {modeLabel(mode)} <span className="text-sm font-normal text-muted">({stations.length} stasiun)</span>
                </h3>
              </summary>
            <ul aria-label={`Stasiun ${modeLabel(mode)}`} className="mt-3 flex flex-wrap gap-2">
              {stations.map((s) => (
                <li key={s.id} className="rounded-full border border-line bg-bg px-3 py-1 text-sm">
                  {s.name}
                </li>
              ))}
            </ul>
            </details>
          </div>
        ))}
      </div>
    </section>
  )
}
