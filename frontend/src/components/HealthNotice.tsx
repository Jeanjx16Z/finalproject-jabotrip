import type { HealthState } from '../hooks/useHealth'

/** Pesan konfigurasi bila server tak terjangkau atau belum siap (PRD: app tetap start tanpa API key). */
export function HealthNotice({ state }: { state: HealthState }) {
  if (state.status === 'loading') return null

  const problems: string[] =
    state.status === 'error'
      ? ['Server belum dapat dihubungi. Pencarian rute dan chatbot baru berfungsi setelah server aktif.']
      : [
          ...(state.health.llm_configured
            ? []
            : ['Kunci API Google belum diisi pada konfigurasi server (.env), jadi chatbot belum memberi jawaban asli. Jawaban yang muncul masih contoh.']),
          ...(state.health.index_ready
            ? []
            : ['Indeks dokumen belum siap, jadi jawaban chatbot belum dapat disertai sumber.']),
        ]

  if (problems.length === 0) return null

  return (
    <div role={state.status === 'error' ? 'alert' : 'status'} className="border-b border-warn-line bg-warn-bg text-warn-ink">
      <ul className="mx-auto max-w-6xl space-y-1 px-4 py-3 text-sm">
        {problems.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </div>
  )
}
