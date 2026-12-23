import { ChatProvider } from './components/chat/ChatProvider'
import { FareInfo } from './components/FareInfo'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { HealthNotice } from './components/HealthNotice'
import { Hero } from './components/Hero'
import { MockBadge } from './components/MockBadge'
import { RouteSearch } from './components/RouteSearch'
import { StationList } from './components/StationList'
import { WhyRide } from './components/WhyRide'
import { useHealth } from './hooks/useHealth'
import { useTheme } from './hooks/useTheme'

export default function App() {
  const { theme, toggle } = useTheme()
  const health = useHealth()

  return (
    <ChatProvider>
      <a href="#konten" className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:m-2 focus:rounded focus:bg-surface focus:p-2">
        Lewati ke konten
      </a>
      <Header theme={theme} onToggleTheme={toggle} />
      {import.meta.env.VITE_USE_MOCK === 'true' && <MockBadge />}
      <HealthNotice state={health} />
      <main id="konten">
        <Hero />
        <RouteSearch />
        <WhyRide />
        <StationList />
        <FareInfo />
      </main>
      <Footer />
    </ChatProvider>
  )
}
