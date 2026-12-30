import krl from '../assets/logos/krl.webp'
import lrt from '../assets/logos/lrt.webp'
import mrt from '../assets/logos/mrt.webp'
import tj from '../assets/logos/tj.webp'

const LOGOS: Record<string, string> = { krl, lrt, mrt, transjakarta: tj }

/** Logo operator. Hiasan saja: nama moda selalu ditulis di sebelahnya. */
export function ModeLogo({ mode, size = 'size-6' }: { mode: string; size?: string }) {
  const key = mode.toLowerCase()
  const src = Object.hasOwn(LOGOS, key) ? LOGOS[key] : undefined
  if (!src) return null
  return <img src={src} alt="" className={`${size} shrink-0 rounded-full bg-white object-contain p-px`} />
}
