import type { RouteMode } from '../api/types'
import { useChatActions } from '../context/ChatActions'
import { ModeLogo } from './ModeLogo'

interface Props {
  value: RouteMode
  onChange: (mode: RouteMode) => void
}

const OPTIONS: Array<{ value: RouteMode; label: string; logos: string[] }> = [
  { value: 'all', label: 'Semua Moda', logos: [] },
  { value: 'krl', label: 'KRL', logos: ['krl'] },
  { value: 'mrt_lrt', label: 'MRT/LRT', logos: ['mrt', 'lrt'] },
]

const pill = 'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors'

/** Filter moda (radio group). TransJakarta tidak punya mesin rute, jadi dilayani chatbot. */
export function ModeTabs({ value, onChange }: Props) {
  const chat = useChatActions()
  return (
    <div role="radiogroup" aria-label="Moda transportasi" className="flex flex-wrap gap-2">
      {OPTIONS.map((o) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={`${pill} ${selected ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface hover:border-primary'}`}
          >
            {o.logos.map((m) => (
              <ModeLogo key={m} mode={m} size="size-7" />
            ))}
            {o.label}
          </button>
        )
      })}
      {/* Bukan pilihan radio: tombol ini membuka chat dengan awal pertanyaan */}
      <button
        type="button"
        disabled={!chat?.compose}
        title="Tanyakan lewat chatbot"
        onClick={() => chat?.compose?.('Bagaimana naik TransJakarta dari ')}
        className={`${pill} border-line bg-surface enabled:hover:border-primary disabled:text-muted disabled:opacity-70`}
      >
        <ModeLogo mode="transjakarta" size="size-7" />
        TransJakarta
      </button>
    </div>
  )
}
