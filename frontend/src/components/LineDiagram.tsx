import { useCallback, useState } from 'react'

import edgesJson from '../../../data/edges.json'
import stationsJson from '../../../data/stations.json'
import type { Station } from '../api/types'
import { buildLines, transfersAt } from '../lib/lines'
import { LINE_COLORS } from '../lib/lineStyle'
import { ModeLogo } from './ModeLogo'
import { NetworkMap } from './NetworkMap'

const stations = new Map<string, Station>(
  stationsJson.map((s) => [s.id, { id: s.id, name: s.name, mode: s.mode, lines: s.lines }]),
)
const lines = buildLines(edgesJson)
const ALL = 'Peta Lengkap'
const STEP = 104 // lebar satu stasiun pada diagram mendatar, dalam px

/** Ruas yang disorot dari hasil pencarian: kunci `nama jalur|nama stasiun`. */
export interface Highlight {
  line: string
  keys: Set<string>
}

interface Props {
  highlight: Highlight | null
  onClearHighlight: () => void
  onPick: (field: 'origin' | 'destination', station: Station) => void
}

/** Diagram skematik per jalur, dibangun dari data/ tim saat build. */
export default function LineDiagram({ highlight, onPick, onClearHighlight }: Props) {
  const [name, setName] = useState(ALL)
  const [selected, setSelected] = useState<string | null>(null)
  const [seen, setSeen] = useState(highlight)
  // Sorotan baru dari hasil pencarian memindahkan tab ke jalurnya
  if (highlight !== seen) {
    setSeen(highlight)
    if (highlight) setName(ALL)
  }

  const [version, setVersion] = useState(0)

  const line = lines.find((l) => l.name === name) ?? lines[0]!
  const color = LINE_COLORS[line.name] ?? 'var(--primary)'

  const choose = (next: string) => {
    setName(next)
    setSelected(null)
  }

  const actions = (station: Station) => (
    <div className="flex flex-wrap gap-2">
      {(['origin', 'destination'] as const).map((field) => (
        <button
          key={field}
          type="button"
          onClick={() => {
            setSelected(null)
            onPick(field, station)
          }}
          className="rounded-full border border-primary px-3 py-1 text-xs font-semibold text-link"
        >
          {field === 'origin' ? 'Jadikan asal' : 'Jadikan tujuan'}
        </button>
      ))}
    </div>
  )
  const picked = selected ? stations.get(selected.replace(/^\d+-/, '')) : undefined

  // Panel pilihan ada di bawah peta, jadi digulirkan ke layar begitu muncul
  const reveal = useCallback((el: HTMLDivElement | null) => el?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }), [])

  const resetMap = () => {
    choose(ALL)
    setVersion((v) => v + 1) // ukuran dan posisi geser kembali ke awal
    onClearHighlight()
  }

  return (
    <div onKeyDown={(e) => e.key === 'Escape' && setSelected(null)}>
      <div role="group" aria-label="Pilih jalur" className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={name === ALL}
          onClick={() => choose(ALL)}
          className="rounded-full border-2 border-line bg-surface px-4 py-1 text-sm font-bold aria-pressed:border-primary aria-pressed:bg-accent-soft"
        >
          {ALL}
        </button>
        {lines.map((l) => (
          <button
            key={l.name}
            type="button"
            aria-pressed={l.name === name}
            onClick={() => choose(l.name)}
            className="inline-flex items-center gap-2 rounded-full border-2 border-line bg-surface py-1 pr-3 pl-1 text-sm font-semibold aria-pressed:bg-accent-soft"
            style={l.name === name ? { borderColor: LINE_COLORS[l.name] } : undefined}
          >
            <ModeLogo mode={l.mode} />
            {l.name}
          </button>
        ))}
        <button type="button" onClick={resetMap} className="ml-auto text-sm font-semibold text-link underline">
          Reset peta
        </button>
      </div>

      <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
        {name === ALL ? (
          <>
            <NetworkMap key={version} stations={stations} edges={edgesJson} highlight={highlight?.keys ?? null} selected={selected} onSelect={(id) => setSelected(selected === id ? null : id)} />
            <ul aria-label="Keterangan warna" className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {lines.map((l) => (
                <li key={l.name} className="flex items-center gap-1.5">
                  <span className="h-1.5 w-5 rounded-full" style={{ background: LINE_COLORS[l.name] }} />
                  {l.name}
                </li>
              ))}
              <li className="text-muted">Garis putus-putus: jalan kaki</li>
            </ul>
          </>
        ) : (
          <div tabIndex={0} role="region" aria-label={`Diagram ${line.name}`} className="overflow-x-auto pb-3">
            {line.segments.map((segment, n) => {
              const main = line.segments[0]!.stations
              const from = segment.branchFrom
              return (
                // cabang digeser agar mulai di bawah stasiun asalnya
                <div key={n} className={`w-max ${n > 0 ? 'mt-4' : ''}`} style={from ? { marginLeft: Math.max(0, main.indexOf(from)) * STEP } : undefined}>
                  {from && <h3 className="mb-1 text-sm font-bold">Cabang dari {stations.get(from)?.name}</h3>}
                  <ol aria-label={from ? `Cabang ${line.name}` : `Lintas utama ${line.name}`} className="flex items-start">
                    {segment.stations.map((id, i) => {
                      const station = stations.get(id)!
                      const transfers = transfersAt(id, line.name, lines, edgesJson)
                      const on = highlight?.keys.has(`${line.name}|${station.name}`) ?? false
                      const key = `${n}-${id}`
                      return (
                        <li key={key} className="relative shrink-0 text-center" style={{ width: STEP }}>
                          <span
                            aria-hidden="true"
                            className={`absolute top-3 h-1.5 ${i === 0 ? 'left-1/2' : 'left-0'} ${i === segment.stations.length - 1 ? 'right-1/2' : 'right-0'}`}
                            style={{ background: color }}
                          />
                          <button
                            type="button"
                            aria-expanded={selected === key}
                            onClick={() => setSelected(selected === key ? null : key)}
                            className={`relative w-full rounded-lg px-1 pt-1.5 pb-1 text-xs hover:bg-accent-soft ${on || selected === key ? 'bg-accent-soft font-bold' : ''}`}
                          >
                            <span
                              aria-hidden="true"
                              className={`mx-auto mb-2 block rounded-full border-[3px] bg-surface ${transfers.length > 0 ? 'size-5' : 'size-4'}`}
                              style={{ borderColor: color, ...(on && { background: color }) }}
                            />
                            {station.name}
                            {on && <span className="sr-only"> (dilewati rute terpilih)</span>}
                            {transfers.length > 0 && <span className="mt-0.5 block text-[10px] font-normal text-muted">⇄ {transfers.map((t) => t.replace(/^KRL | Line$/g, '')).join(', ')}</span>}
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                </div>
              )
            })}
          </div>
        )}
        {picked && (
          <div key={selected} ref={reveal} className="mt-3 flex scroll-mb-24 flex-wrap items-center gap-3 rounded-xl bg-accent-soft p-3">
            <p className="font-bold">{picked.name}</p>
            {actions(picked)}
            <button type="button" onClick={() => setSelected(null)} className="ml-auto text-sm font-semibold underline">
              Batal
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
