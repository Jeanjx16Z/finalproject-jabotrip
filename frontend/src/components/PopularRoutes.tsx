import type { Station } from '../api/types'
import { useChatActions } from '../context/ChatActions'
import { usePopularRoutes } from '../hooks/usePopularRoutes'
import { modeLabel } from '../lib/format'
import type { PopularRoute } from '../lib/popularRoutes'

interface Props {
  onPick: (origin: Station, destination: Station) => void
  /** Hanya untuk test: ganti daftar bawaan. Harus berupa array yang stabil (bukan dibuat ulang tiap render). */
  routes?: PopularRoute[]
}

const card =
  'flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-left transition-colors'

/** Subjudul diturunkan dari data stasiun asli, bukan ditulis tangan. */
function modesOf(a: Station, b: Station): string {
  return [...new Set([a.mode, b.mode])].map(modeLabel).join(' + ')
}

export function PopularRoutes({ onPick, routes }: Props) {
  const items = usePopularRoutes(routes)
  const chat = useChatActions()

  if (items.length === 0) return null

  return (
    <section aria-labelledby="populer-judul" className="mx-auto max-w-6xl px-4 py-10">
      <h2 id="populer-judul" className="mb-4 text-2xl font-bold">
        Rute Komuter Populer
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.id}>
            {item.kind === 'search' ? (
              <button type="button" onClick={() => onPick(item.origin, item.destination)} className={`${card} hover:border-primary`}>
                <span>
                  <span className="block font-bold">
                    {item.origin.name} → {item.destination.name}
                  </span>
                  <span className="block text-sm text-muted">{modesOf(item.origin, item.destination)}</span>
                </span>
                <span aria-hidden="true" className="text-xl text-muted">›</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!chat}
                title={chat ? undefined : 'Segera hadir lewat chatbot'}
                onClick={() => chat?.ask(item.question)}
                className={`${card} ${chat ? 'hover:border-primary' : 'cursor-not-allowed opacity-70'}`}
              >
                <span>
                  <span className="block font-bold">{item.title}</span>
                  <span className="block text-sm text-muted">{item.caption}</span>
                </span>
                <span aria-hidden="true" className="text-xl text-muted">›</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
