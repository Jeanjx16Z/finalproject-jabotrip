import { useEffect, useRef, useState } from 'react'

import type { Station } from '../api/types'
import { type Edge, WALK_MODE } from '../lib/lines'
import { LINE_COLORS } from '../lib/lineStyle'
import { LABELS, MAP_HEIGHT, MAP_WIDTH, POSITIONS } from '../lib/mapLayout'
import { modeLabel } from '../lib/format'

interface Props {
  stations: Map<string, Station>
  edges: Edge[]
  /** Nama stasiun yang dilewati per jalur (`jalur|nama`), dari hasil pencarian. */
  highlight: Set<string> | null
  selected: string | null
  onSelect: (id: string) => void
}

const ZOOMS = [0.5, 0.75, 1]
const TOP = 80 // ruang untuk nama miring di baris teratas

export function NetworkMap({ stations, edges, highlight, selected, onSelect }: Props) {
  const [zoom, setZoom] = useState(1)
  const [hover, setHover] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const at = (id: string) => {
    const s = stations.get(id)!
    return POSITIONS.get(`${s.mode}:${s.name}`)
  }
  const isOn = (e: Edge) => !!highlight?.has(`${e.line}|${stations.get(e.from)!.name}`) && highlight.has(`${e.line}|${stations.get(e.to)!.name}`)
  const onIds = new Set(edges.filter(isOn).flatMap((e) => [e.from, e.to]))
  const focus = [...onIds][0]

  // Geser ke awal rute yang disorot, atau ke pusat jaringan saat pertama dibuka
  useEffect(() => {
    const el = box.current
    if (!el) return
    const [x, y] = (focus && at(focus)) || [1600, 500]
    el.scrollLeft = x * zoom - el.clientWidth / 2
    el.scrollTop = (y + TOP) * zoom - el.clientHeight / 2
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, zoom])

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">Geser untuk menjelajah. Ukuran:</span>
        {ZOOMS.map((z) => (
          <button key={z} type="button" aria-pressed={z === zoom} onClick={() => setZoom(z)} className="rounded-full border border-line px-3 py-1 font-semibold aria-pressed:border-primary aria-pressed:bg-accent-soft">
            {z * 100}%
          </button>
        ))}
      </div>
      <p aria-live="polite" className="mb-2 min-h-5 text-sm font-semibold">
        {hover ? `${stations.get(hover)!.name} · ${[...new Set(edges.filter((e) => e.mode !== WALK_MODE && (e.from === hover || e.to === hover)).map((e) => e.line))].join(', ')}` : ''}
      </p>
      <div ref={box} tabIndex={0} role="region" aria-label="Peta lengkap jaringan" className="max-h-[70vh] overflow-auto rounded-xl border border-line bg-bg">
        <svg width={MAP_WIDTH * zoom} height={(MAP_HEIGHT + TOP) * zoom} viewBox={`0 ${-TOP} ${MAP_WIDTH} ${MAP_HEIGHT + TOP}`} className="block">
          {edges.map((e, i) => {
            const a = at(e.from)
            const b = at(e.to)
            if (!a || !b) return null
            const walk = e.mode === WALK_MODE
            return (
              <line
                key={i}
                x1={a[0]}
                y1={a[1]}
                x2={b[0]}
                y2={b[1]}
                stroke={walk ? 'var(--muted)' : (LINE_COLORS[e.line] ?? 'var(--primary)')}
                strokeWidth={walk ? 4 : isOn(e) ? 14 : 7}
                strokeDasharray={walk ? '6 6' : undefined}
                strokeLinecap="round"
                opacity={highlight && !walk && !isOn(e) ? 0.25 : 1}
              />
            )
          })}
          {[...stations.values()].map((s) => {
            const p = at(s.id)
            if (!p) return null
            // Ruas mendatar: nama dimiringkan di atas; ruas tegak: nama di samping kanan
            const flat = edges.some((e) => {
              if (e.mode === WALK_MODE || (e.from !== s.id && e.to !== s.id)) return false
              const q = at(e.from === s.id ? e.to : e.from)
              return !!q && Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1])
            })
            const label = LABELS.get(`${s.mode}:${s.name}`)
            const tilted = flat && !label
            const active = selected === s.id || hover === s.id || onIds.has(s.id)
            return (
              <g
                key={s.id}
                role="button"
                tabIndex={0}
                aria-label={`Stasiun ${s.name}, ${modeLabel(s.mode)}`}
                aria-pressed={selected === s.id}
                onClick={() => onSelect(s.id)}
                onPointerEnter={() => setHover(s.id)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(s.id)}
                onBlur={() => setHover(null)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onSelect(s.id)
                  }
                }}
                className="cursor-pointer"
              >
                <circle cx={p[0]} cy={p[1]} r={18} fill="transparent" />
                <circle cx={p[0]} cy={p[1]} r={hover === s.id ? 13 : active ? 10 : 7} fill={active ? 'var(--ink)' : 'var(--surface)'} stroke="var(--ink)" strokeWidth={3} />
                <text
                  x={p[0] + (label?.dx ?? (flat ? 6 : 14))}
                  y={p[1] + (label?.dy ?? (flat ? -14 : 5))}
                  textAnchor={label?.anchor}
                  transform={tilted ? `rotate(-40 ${p[0] + 6} ${p[1] - 14})` : undefined}
                  fontSize={hover === s.id ? 22 : 15}
                  fontWeight={active ? 700 : 500}
                  fill="var(--ink)"
                  stroke="var(--bg)"
                  strokeWidth={4}
                  paintOrder="stroke"
                >
                  {s.name}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    </>
  )
}
