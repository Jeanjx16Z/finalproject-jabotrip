import { useState } from 'react'

import type { RouteRequest, Station } from '../api/types'
import { type SavedRoute, sameRoute, useSavedRoutes } from '../hooks/useSavedRoutes'
import { useRouteSearch } from '../hooks/useRouteSearch'
import { nowHHMM } from '../lib/format'
import type { PopularRoute } from '../lib/popularRoutes'
import type { ModeChoice } from './ModeTabs'
import { PopularRoutes } from './PopularRoutes'
import { RouteResults } from './RouteResults'
import { SearchForm } from './SearchForm'
import { WhyRide } from './WhyRide'

interface Props {
  /** Hanya untuk test; lihat PopularRoutes. */
  popularRoutes?: PopularRoute[]
}

/** Form pencarian (menumpuk di tepi bawah hero), hasilnya, dan rute populer. */
export function RouteSearch({ popularRoutes }: Props) {
  const { state, search, retry } = useRouteSearch()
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

  function pickPopular(origin: Station, destination: Station) {
    setPreset((p) => ({ origin, destination, nonce: (p?.nonce ?? 0) + 1 }))
    run({ origin_id: origin.id, destination_id: destination.id, depart_at: nowHHMM(), mode: 'all' }, 'all', origin, destination)
  }

  return (
    <>
      <div className="relative z-10 mx-auto -mt-16 max-w-6xl px-4">
        <SearchForm
          key={preset?.nonce ?? 0}
          initial={preset ?? undefined}
          busy={state.status === 'loading'}
          onSubmit={run}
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
        onToggleSave={() => current && toggle(current.pair)}
      />
      <WhyRide />
      <PopularRoutes onPick={pickPopular} routes={popularRoutes} />
    </>
  )
}
