import { lazy, Suspense, useEffect, useRef } from 'react'

import { userMessage, type AnyErrorCode } from '../../api/errors'
import { CHAT_MAX_LENGTH, type ChatStage, type SourceOrigin } from '../../api/types'
import type { ChatItem } from '../../hooks/useChat'
import { ModeBadge } from '../ModeBadge'
import { SafeLink } from './SafeLink'

/** Dimuat saat jawaban pertama datang. Bila gagal dimuat, tampilkan teks polos (tetap aman). */
const Markdown = lazy(() =>
  import('./Markdown')
    .then((m) => ({ default: m.Markdown }))
    .catch(() => ({ default: ({ text }: { text: string }) => <p className="whitespace-pre-wrap">{text}</p> })),
)

const STAGE_TEXT: Record<ChatStage, string> = {
  thinking: 'Sedang berpikir…',
  searching: 'Mencari informasi…',
  routing: 'Menghitung rute…',
}
const QUICK = ['Tarif KRL berapa?', 'Jam operasional MRT', 'Dari Depok ke Sudirman', 'Kenapa naik transum?']
const ORIGIN_TEXT: Record<SourceOrigin, string> = { dokumen: 'Dokumen', web: 'Web', graph: 'Data rute' }
const NOT_RETRYABLE: AnyErrorCode[] = ['LLM_NOT_CONFIGURED', 'INPUT_INVALID']

/** Teks INPUT_INVALID bawaan berbicara soal form rute, jadi chat punya teks sendiri. */
const errorText = (code: AnyErrorCode) =>
  code === 'INPUT_INVALID' ? 'Pesan tidak dapat diproses. Tulis ulang atau persingkat pesanmu.' : userMessage(code)

interface Props {
  modal: boolean
  items: ChatItem[]
  stage: ChatStage | null
  busy: boolean
  reconnecting: boolean
  cooldown: number
  draft: string
  onDraft: (text: string) => void
  onSubmit: () => void
  onQuick: (question: string) => void
  onRetry: (id: number) => void
  onClose: () => void
}

export function ChatPanel({ modal, items, stage, busy, reconnecting, cooldown, draft, onDraft, onSubmit, onQuick, onRetry, onClose }: Props) {
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const logRef = useRef<HTMLDivElement>(null)

  useEffect(() => inputRef.current?.focus(), [])

  useEffect(() => {
    const log = logRef.current
    if (log) log.scrollTop = log.scrollHeight
  }, [items, stage])

  return (
    <div
      role="dialog"
      aria-modal={modal}
      aria-labelledby="chat-judul"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="fixed inset-0 z-40 flex flex-col bg-surface sm:inset-auto sm:right-4 sm:bottom-4 sm:h-[min(36rem,calc(100dvh-2rem))] sm:w-96 sm:overflow-hidden sm:rounded-2xl sm:border sm:border-line sm:shadow-2xl"
    >
      <div className="flex items-center justify-between gap-3 bg-linear-to-br from-hero-from to-hero-to px-4 py-3 text-white">
        <div>
          <h2 id="chat-judul" className="font-bold">
            Asisten Jabotrip
          </h2>
          <p className="text-xs text-white/85">Tanya rute, tarif, jam operasional</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup chat" className="grid size-9 place-items-center rounded-full text-2xl leading-none hover:bg-white/15">
          ×
        </button>
      </div>

      <div ref={logRef} role="log" aria-busy={busy} className="flex-1 space-y-3 overflow-y-auto bg-bg p-4 text-sm">
        {items.length === 0 && (
          <div className="w-fit max-w-[90%] space-y-2 rounded-2xl rounded-bl-sm border border-line bg-surface px-3 py-2">
            <div className="flex flex-wrap gap-1">
              {['krl', 'transjakarta', 'mrt', 'lrt'].map((m) => (
                <ModeBadge key={m} mode={m} />
              ))}
            </div>
            <p>Halo! Saya asisten Jabotrip 👋 Saya bisa bantu soal rute, tarif, dan jam operasional. Mau ke mana hari ini?</p>
          </div>
        )}
        {items.map((m) =>
          m.role === 'user' ? (
            <p key={m.id} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3 py-2 break-words whitespace-pre-wrap text-on-primary">
              {m.text}
            </p>
          ) : (
            <div key={m.id} className="w-fit max-w-[90%] space-y-2 rounded-2xl rounded-bl-sm border border-line bg-surface px-3 py-2 break-words">
              {m.text && (
                <Suspense fallback={<p className="whitespace-pre-wrap">{m.text}</p>}>
                  <Markdown text={m.text} />
                </Suspense>
              )}
              {m.pending && !m.text && (
                <p role="status" className="text-muted">
                  {reconnecting ? 'Menghubungkan ulang…' : STAGE_TEXT[stage ?? 'thinking']}
                </p>
              )}
              {m.sources.length > 0 && (
                <div className="border-t border-line pt-2">
                  <h3 className="font-semibold">Sumber</h3>
                  <ul className="mt-1 space-y-2">
                    {m.sources.map((s, i) => (
                      <li key={i}>
                        <SafeLink url={s.url}>{s.title}</SafeLink>
                        <span className="ml-2 text-xs text-muted">{ORIGIN_TEXT[s.origin]}</span>
                        <p className="text-xs text-muted">{s.snippet}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {m.error && (
                <div role="alert" className="rounded-lg border border-warn-line bg-warn-bg px-3 py-2 text-warn-ink">
                  <p>{errorText(m.error)}</p>
                  {!NOT_RETRYABLE.includes(m.error) && (
                    <button type="button" disabled={busy || cooldown > 0} onClick={() => onRetry(m.id)} className="mt-1 font-semibold underline disabled:opacity-60">
                      Coba lagi
                    </button>
                  )}
                </div>
              )}
            </div>
          ),
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit()
        }}
        className="border-t border-line p-3"
      >
        {items.length === 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {QUICK.map((q) => (
              <button key={q} type="button" disabled={busy || cooldown > 0} onClick={() => onQuick(q)} className="rounded-full border border-primary px-3 py-1 text-xs font-semibold text-link hover:bg-accent-soft disabled:opacity-60">
                {q}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            rows={2}
            maxLength={CHAT_MAX_LENGTH}
            aria-label="Pesan"
            placeholder="Tulis pertanyaanmu"
            value={draft}
            onChange={(e) => onDraft(e.target.value)}
            onKeyDown={(e) => {
              // Enter mengirim; Shift+Enter baris baru. Abaikan saat IME sedang menyusun huruf
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                onSubmit()
              }
            }}
            className="min-w-0 flex-1 resize-none rounded-xl border border-line bg-bg px-3 py-2 text-base text-ink"
          />
          <button type="submit" disabled={busy || cooldown > 0 || !draft.trim()} className="rounded-xl bg-cta px-4 py-3 text-sm font-bold text-on-cta disabled:opacity-60">
            Kirim
          </button>
        </div>
        <p className="mt-1 flex justify-between gap-2 text-xs text-muted">
          <span>{cooldown > 0 && `Bisa mengirim lagi dalam ${cooldown} detik.`}</span>
          <span>
            {draft.length}/{CHAT_MAX_LENGTH}
          </span>
        </p>
      </form>
    </div>
  )
}
