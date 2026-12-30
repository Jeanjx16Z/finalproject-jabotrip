import { modeLabel } from '../lib/format'
import { ModeLogo } from './ModeLogo'

const COLORS: Record<string, string> = { krl: 'bg-[#c92a27]', mrt: 'bg-[#1b3a8c]', lrt: 'bg-[#a35c00]', transjakarta: 'bg-[#0b5ea8]' }

export function ModeBadge({ mode }: { mode: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md py-0.5 pr-2 pl-0.5 text-xs font-bold text-white ${COLORS[mode.toLowerCase()] ?? 'bg-hero-to'}`}>
      <ModeLogo mode={mode} size="size-5" />
      {modeLabel(mode)}
    </span>
  )
}
