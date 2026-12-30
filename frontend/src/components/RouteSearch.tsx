import { useState } from 'react'

import type { Station } from '../api/types'
import { useRouteSearch } from '../hooks/useRouteSearch'
import { nowHHMM } from '../lib/format'
import type { PopularRoute } from '../lib/popularRoutes'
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

  function pickPopular(origin: Station, destination: Station) {
    setPreset((p) => ({ origin, destination, nonce: (p?.nonce ?? 0) + 1 }))
    void search({ origin_id: origin.id, destination_id: destination.id, depart_at: nowHHMM(), mode: 'all' })
  }

  return (
    <>
      <div className="relative z-10 mx-auto -mt-16 max-w-6xl px-4">
        <SearchForm
          key={preset?.nonce ?? 0}
          initial={preset ?? undefined}
          busy={state.status === 'loading'}
          onSubmit={search}
        />
      </div>
      <RouteResults state={state} onRetry={retry} />
      <WhyRide />
      <PopularRoutes onPick={pickPopular} routes={popularRoutes} />
    </>
  )
}
