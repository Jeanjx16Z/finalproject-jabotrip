import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { HealthNotice } from './components/HealthNotice'
import { Hero } from './components/Hero'
import { MockBadge } from './components/MockBadge'
import { RouteSearch } from './components/RouteSearch'
import { useHealth } from './hooks/useHealth'
import { useTheme } from './hooks/useTheme'

export default function App() {
  const { theme, toggle } = useTheme()
  const health = useHealth()

  return (
    <>
      <a href="#konten" className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:m-2 focus:rounded focus:bg-surface focus:p-2">
        Lewati ke konten
      </a>
      <Header theme={theme} onToggleTheme={toggle} />
      {import.meta.env.VITE_USE_MOCK === 'true' && <MockBadge />}
      <HealthNotice state={health} />
      <main id="konten">
        <Hero />
        <RouteSearch />
        {/* Kerangka section; isinya diisi pada milestone berikutnya */}
        <section id="peta-rute" className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold">Peta Rute</h2>
          <p className="mt-2 text-muted">Peta rute resmi akan ditampilkan di sini.</p>
        </section>
        <section id="tarif-info" className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-2xl font-bold">Tarif &amp; Info</h2>
          <p className="mt-2 text-muted">Informasi tarif akan ditampilkan dari data bersumber resmi.</p>
        </section>
      </main>
      <Footer />
    </>
  )
}
