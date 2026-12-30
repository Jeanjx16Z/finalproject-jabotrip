import { useState } from 'react'

import edgesJson from '../../../data/edges.json'
import stationsJson from '../../../data/stations.json'
import type { Station } from '../api/types'
import { buildLines, transfersAt } from '../lib/lines'
import { ModeLogo } from './ModeLogo'

const stations = new Map<string, Station>(
  stationsJson.map((s) => [s.id, { id: s.id, name: s.name, mode: s.mode, lines: s.lines }]),
)
const lines = buildLines(edgesJson)

const COLORS: Record<string, string> = {
  'MRT Utara-Selatan': '#2f55c8',
  'LRT Jakarta': '#d97706',
  'KRL Bogor Line': '#dc2626',
  'KRL Cikarang Line': '#0284c7',
  'KRL Rangkasbitung Line': '#16a34a',
  'KRL Tangerang Line': '#92603a',
  'KRL Tanjung Priok Line': '#db2777',
}

/** Ruas yang disorot dari hasil pencarian: kunci `nama jalur|nama stasiun`. */
export interface Highlight {
  line: string
  keys: Set<string>
}

interface Props {
  highlight: Highlight | null
  onPick: (field: 'origin' | 'destination', station: Station) => void
}

/** Diagram skematik per jalur, dibangun dari data/ tim saat build. */
export default function LineDiagram({ highlight, onPick }: Props) {
  const [name, setName] = useState(highlight?.line ?? lines[0]!.name)
  const [selected, setSelected] = useState<string | null>(null)
  const [seen, setSeen] = useState(highlight)
  // Sorotan baru dari hasil pencarian memindahkan tab ke jalurnya
  if (highlight !== seen) {
    setSeen(highlight)
    if (highlight) setName(highlight.line)
  }

  const line = lines.find((l) => l.name === name) ?? lines[0]!
  const color = COLORS[line.name] ?? 'var(--primary)'

  return (
    <>
      <div role="group" aria-label="Pilih jalur" className="mt-4 flex flex-wrap gap-2">
        {lines.map((l) => (
          <button
            key={l.name}
            type="button"
            aria-pressed={l.name === line.name}
            onClick={() => {
              setName(l.name)
              setSelected(null)
            }}
            className="inline-flex items-center gap-2 rounded-full border-2 border-line bg-surface py-1 pr-3 pl-1 text-sm font-semibold aria-pressed:bg-accent-soft"
            style={l.name === line.name ? { borderColor: COLORS[l.name] } : undefined}
          >
            <ModeLogo mode={l.mode} />
            {l.name}
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border border-line bg-surface p-4 md:p-6">
        {line.segments.map((segment, n) => (
          <div key={n} className={n > 0 ? 'mt-6' : ''}>
            {segment.branchFrom && (
              <h3 className="mb-2 font-bold">Cabang dari {stations.get(segment.branchFrom)?.name}</h3>
            )}
            <ol aria-label={segment.branchFrom ? `Cabang ${line.name}` : `Lintas utama ${line.name}`}>
              {segment.stations.map((id, i) => {
                const station = stations.get(id)!
                const transfers = transfersAt(id, line.name, lines, edgesJson)
                const on = highlight?.keys.has(`${line.name}|${station.name}`) ?? false
                const key = `${n}-${id}`
                return (
                  <li key={key} className="relative pl-8">
                    {/* garis jalur di kiri */}
                    <span
                      aria-hidden="true"
                      className={`absolute left-2 w-1.5 ${i === 0 ? 'top-3' : 'top-0'} ${i === segment.stations.length - 1 ? 'h-3' : 'bottom-0'}`}
                      style={{ background: color }}
                    />
                    <span
                      aria-hidden="true"
                      className={`absolute top-2 rounded-full border-[3px] bg-surface ${transfers.length > 0 ? 'left-0.5 size-4.5' : 'left-1 size-3.5'}`}
                      style={{ borderColor: color, ...(on && { background: color }) }}
                    />
                    <button
                      type="button"
                      aria-expanded={selected === key}
                      onClick={() => setSelected(selected === key ? null : key)}
                      className={`w-full rounded-lg px-2 py-1 text-left hover:bg-accent-soft ${on ? 'bg-accent-soft font-bold' : ''}`}
                    >
                      {station.name}
                      {on && <span className="sr-only"> (dilewati rute terpilih)</span>}
                      {transfers.length > 0 && <span className="block text-xs font-normal text-muted">⇄ {transfers.join(', ')}</span>}
                    </button>
                    {selected === key && (
                      <div className="flex flex-wrap gap-2 px-2 pt-1 pb-2">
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
                    )}
                  </li>
                )
              })}
            </ol>
          </div>
        ))}
      </div>
    </>
  )
}
