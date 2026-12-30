import { useChatActions } from '../context/ChatActions'
import { ModeLogo } from './ModeLogo'

/** Pilihan di layar. API hanya mengenal mrt_lrt, jadi MRT dan LRT disaring di klien. */
export type ModeChoice = 'all' | 'krl' | 'mrt' | 'lrt'

interface Props {
  value: ModeChoice
  onChange: (mode: ModeChoice) => void
}

const OPTIONS: Array<{ value: ModeChoice; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'krl', label: 'KRL' },
  { value: 'mrt', label: 'MRT' },
  { value: 'lrt', label: 'LRT' },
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
            style={{ order: o.value === 'mrt' || o.value === 'lrt' ? 2 : 0 }}
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={`${pill} ${selected ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface hover:border-primary'}`}
          >
            <ModeLogo mode={o.value} size="size-7" />
            {o.label}
          </button>
        )
      })}
      {/* Bukan pilihan radio: tombol ini membuka chat dengan awal pertanyaan */}
      <button
        type="button"
        disabled={!chat?.compose}
        title="Tanyakan lewat chatbot"
        style={{ order: 1 }}
        onClick={() => chat?.compose?.('Bagaimana naik TransJakarta dari ')}
        className={`${pill} border-line bg-surface enabled:hover:border-primary disabled:text-muted disabled:opacity-70`}
      >
        <ModeLogo mode="transjakarta" size="size-7" />
        TransJakarta
      </button>
    </div>
  )
}
