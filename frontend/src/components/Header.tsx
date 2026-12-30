import { useChatActions } from '../context/ChatActions'
import type { Theme } from '../hooks/useTheme'
import { ThemeToggle } from './ThemeToggle'

interface Props {
  theme: Theme
  onToggleTheme: () => void
}

const NAV = [
  { href: '#beranda', label: 'Beranda' },
  { href: '#diagram-jalur', label: 'Peta Rute' },
  { href: '#tarif-info', label: 'Tarif & Info' },
]

export function Header({ theme, onToggleTheme }: Props) {
  const chat = useChatActions()
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3">
        <a href="#beranda" className="flex items-center gap-2 text-xl font-bold text-link">
          <span className="grid size-8 place-items-center rounded-lg bg-linear-to-br from-hero-from to-hero-to text-base text-white" aria-hidden="true">
            J
          </span>
          Jabotrip
        </a>

        <nav aria-label="Navigasi utama" className="order-last -mx-1 flex w-full gap-1 overflow-x-auto md:order-none md:mx-0 md:w-auto">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className="rounded-md px-3 py-2 text-sm font-semibold whitespace-nowrap hover:bg-accent-soft">
              {item.label}
            </a>
          ))}
          <button
            type="button"
            disabled={!chat?.open}
            onClick={() => chat?.open?.()}
            className="hidden rounded-md px-3 py-2 text-sm font-semibold whitespace-nowrap sm:block enabled:hover:bg-accent-soft disabled:text-muted disabled:opacity-70"
          >
            Bantuan Chatbot
          </button>
        </nav>

        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>
    </header>
  )
}
