import { lazy, Suspense, useState } from 'react'

import type { Route, RouteRequest, Station } from '../api/types'
import { type SavedRoute, sameRoute, useSavedRoutes } from '../hooks/useSavedRoutes'
import { useRouteSearch } from '../hooks/useRouteSearch'
import { nowHHMM } from '../lib/format'
import type { PopularRoute } from '../lib/popularRoutes'
import type { Highlight } from './LineDiagram'
import type { ModeChoice } from './ModeTabs'
import { PopularRoutes } from './PopularRoutes'
import { RouteResults } from './RouteResults'
import { SearchForm } from './SearchForm'
import { WhyRide } from './WhyRide'

// Data jalur cukup besar, jadi dimuat terpisah
const LineDiagram = lazy(() => import('./LineDiagram').catch(() => ({ default: () => <p className="mt-4">Diagram jalur gagal dimuat.</p> })))

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView?.({ behavior: 'smooth' })

interface Props {
  /** Hanya untuk test; lihat PopularRoutes. */
  popularRoutes?: PopularRoute[]
}

/** Form pencarian (menumpuk di tepi bawah hero), hasilnya, dan rute populer. */
export function RouteSearch({ popularRoutes }: Props) {
  const { state, search, retry, reset } = useRouteSearch()
  // nonce mengganti key form agar terisi ulang dengan stasiun dari rute populer
  const [preset, setPreset] = useState<{ origin: Station; destination: Station; nonce: number } | null>(null)

  const { saved, toggle } = useSavedRoutes()
  const [current, setCurrent] = useState<{ pair: SavedRoute; choice: ModeChoice } | null>(null)

  function run(request: RouteRequest, choice: ModeChoice, origin: Station, destination: Station) {
    setCurrent({ pair: { origin, destination }, choice })
    void search(request)
  }

  const choice = current?.choice
  const shown =
    state.status === 'success' && (choice === 'mrt' || choice === 'lrt')
      ? { ...state, routes: state.routes.filter((r) => r.modes.includes(choice)) }
      : state

  const [highlight, setHighlight] = useState<Highlight | null>(null)
  const [pick, setPick] = useState<{ field: 'origin' | 'destination'; station: Station; nonce: number } | null>(null)

  const [resets, setResets] = useState(0)

  // Rute tersimpan sengaja tidak dihapus: itu favorit, bukan isian pencarian
  function resetSearch() {
    reset()
    setPreset(null)
    setPick(null)
    setCurrent(null)
    setHighlight(null)
    setResets((n) => n + 1) // memasang ulang form dan peta dalam keadaan kosong
  }

  function pickFromDiagram(field: 'origin' | 'destination', station: Station) {
    setPick((p) => ({ field, station, nonce: (p?.nonce ?? 0) + 1 }))
    scrollTo('cari-rute')
  }

  function showOnDiagram(route: Route) {
    const first = route.steps.find((s) => s.mode !== 'transfer')
    if (!first) return
    setHighlight({ line: first.line, keys: new Set(route.steps.flatMap((s) => [`${s.line}|${s.from}`, `${s.line}|${s.to}`])) })
    scrollTo('diagram-jalur')
  }

  function pickPopular(origin: Station, destination: Station) {
    setPick(null)
    setPreset((p) => ({ origin, destination, nonce: (p?.nonce ?? 0) + 1 }))
    run({ origin_id: origin.id, destination_id: destination.id, depart_at: nowHHMM(), mode: 'all' }, 'all', origin, destination)
  }

  return (
    <>
      <div className="relative z-10 mx-auto -mt-16 max-w-6xl px-4">
        <SearchForm
          key={`${resets}-${preset?.nonce ?? 0}`}
          onReset={resetSearch}
          initial={preset ?? undefined}
          busy={state.status === 'loading'}
          onSubmit={run}
          pick={pick}
        />
      </div>
      {saved.length > 0 && (
        <section aria-label="Rute tersimpan" className="mx-auto flex max-w-6xl flex-wrap gap-2 px-4 pt-6">
          {saved.map((r) => (
            <button
              key={`${r.origin.id}-${r.destination.id}`}
              type="button"
              onClick={() => pickPopular(r.origin, r.destination)}
              className="rounded-full border border-line bg-surface px-4 py-1.5 text-sm font-semibold hover:border-primary"
            >
              ★ {r.origin.name} ke {r.destination.name}
            </button>
          ))}
        </section>
      )}
      <RouteResults
        state={shown}
        onRetry={retry}
        saved={current !== null && saved.some((r) => sameRoute(r, current.pair))}
        onShow={showOnDiagram}
        onToggleSave={() => current && toggle(current.pair)}
      />
      <WhyRide />
      <PopularRoutes onPick={pickPopular} routes={popularRoutes} />
      <section id="diagram-jalur" aria-labelledby="diagram-judul" className="mx-auto max-w-6xl px-4 py-10">
        <h2 id="diagram-judul" className="text-2xl font-bold">
          Diagram Jalur
        </h2>
        <p className="mt-2 text-muted">Ketuk stasiun untuk memakainya di pencarian. Skema, tidak sesuai skala jarak.</p>
        <Suspense fallback={<p className="mt-4 text-muted">Memuat diagram…</p>}>
          <LineDiagram key={resets} onClearHighlight={() => setHighlight(null)} highlight={highlight} onPick={pickFromDiagram} />
        </Suspense>
      </section>
    </>
  )
}
