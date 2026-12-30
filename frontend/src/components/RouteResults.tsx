import { useEffect, useRef } from 'react'

import { userMessage } from '../api/errors'
import type { Route } from '../api/types'
import { useCooldown } from '../hooks/useCooldown'
import type { RouteSearchState } from '../hooks/useRouteSearch'
import { RouteCard } from './RouteCard'

const RETRYABLE = new Set(['NETWORK', 'TIMEOUT', 'INTERNAL', 'RATE_LIMITED', 'INVALID_RESPONSE'])

interface Props {
  state: RouteSearchState
  onRetry: () => void
  saved: boolean
  onToggleSave: () => void
  onShow: (route: Route) => void
}

function Skeleton() {
  return (
    <div role="status" aria-label="Mencari rute" className="space-y-3">
      {[0, 1].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-2xl border border-line bg-surface motion-reduce:animate-none" />
      ))}
    </div>
  )
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <p className="font-bold">{title}</p>
      <div className="mt-1 text-sm text-muted">{children}</div>
    </div>
  )
}

export function RouteResults({ state, onRetry, saved, onToggleSave, onShow }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null)

  // Pindahkan fokus ke judul saat hasil siap, agar pembaca layar mengetahui ada hasil baru
  useEffect(() => {
    if (state.status === 'success' || state.status === 'error') headingRef.current?.focus()
  }, [state.status])

  const [cooldown, startCooldown] = useCooldown()
  useEffect(() => {
    if (state.status === 'error' && state.code === 'RATE_LIMITED') startCooldown()
  }, [state, startCooldown])

  if (state.status === 'idle') return null

  const empty =
    (state.status === 'success' && state.routes.length === 0) || (state.status === 'error' && state.code === 'NO_ROUTE')

  return (
    <section aria-labelledby="hasil-judul" className="mx-auto max-w-6xl px-4 py-10">
      <h2 id="hasil-judul" ref={headingRef} tabIndex={-1} className="mb-4 text-2xl font-bold outline-none">
        Hasil Pencarian
      </h2>

      {state.status === 'loading' && <Skeleton />}

      {empty && (
        <Notice title="Rute tidak ditemukan">
          <p>{userMessage('NO_ROUTE')}</p>
        </Notice>
      )}

      {state.status === 'error' && !empty && (
        <div role="alert">
          <Notice title="Pencarian belum berhasil">
            <p>{userMessage(state.code)}</p>
            {RETRYABLE.has(state.code) && (
              <button type="button" onClick={onRetry} disabled={cooldown > 0} className="mt-3 disabled:opacity-60 rounded-lg border border-primary px-3 py-1.5 font-semibold text-link hover:bg-accent-soft">
                Coba lagi
              </button>
            )}
            {cooldown > 0 && <p className="mt-2">Bisa dicoba lagi dalam {cooldown} detik.</p>}
          </Notice>
        </div>
      )}

      {state.status === 'success' && state.routes.length > 0 && (
        <ul className="space-y-3" aria-label="Alternatif rute">
          {state.routes.map((r, i) => (
            <RouteCard key={i} route={r} saved={saved} onToggleSave={onToggleSave} onShow={onShow} />
          ))}
        </ul>
      )}
    </section>
  )
}
