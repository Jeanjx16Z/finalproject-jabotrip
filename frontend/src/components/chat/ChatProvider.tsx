import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { ChatActionsProvider } from '../../context/ChatActions'
import { useChat } from '../../hooks/useChat'
import { ChatPanel } from './ChatPanel'

/** Tombol chat mengambang + panel, sekaligus menyediakan aksi chat untuk seluruh halaman. */
export function ChatProvider({ children }: { children: React.ReactNode }) {
  const { items, stage, busy, reconnecting, cooldown, send, retry } = useChat()
  const [isOpen, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const opener = useRef<HTMLElement | null>(null)
  const fab = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  // Di layar kecil panel menutupi seluruh halaman, jadi isi di belakangnya dinonaktifkan
  const [isSmall, setSmall] = useState(false)

  useEffect(() => {
    const query = window.matchMedia?.('(max-width: 639px)')
    if (!query) return
    const sync = () => setSmall(query.matches)
    sync()
    query.addEventListener?.('change', sync)
    return () => query.removeEventListener?.('change', sync)
  }, [])

  const open = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) opener.current = document.activeElement
    setOpen(true)
  }, [])

  const compose = useCallback(
    (text: string) => {
      setDraft(text)
      open()
    },
    [open],
  )

  // Bila masih menunggu jawaban, pertanyaan disimpan di kolom input, bukan dibuang
  const ask = useCallback(
    (question: string) => {
      open()
      if (!send(question)) setDraft(question)
    },
    [open, send],
  )

  const actions = useMemo(() => ({ ask, open, compose }), [ask, open, compose])

  // Kembalikan fokus ke pemicu setelah panel ditutup
  useEffect(() => {
    if (wasOpen.current && !isOpen) {
      const target = opener.current
      if (target?.isConnected && target !== document.body) target.focus()
      else fab.current?.focus()
    }
    wasOpen.current = isOpen
  }, [isOpen])

  return (
    <ChatActionsProvider value={actions}>
      <div className="contents" inert={isOpen && isSmall}>
        {children}
      </div>
      {isOpen && (
        <ChatPanel
          modal={isSmall}
          items={items}
          stage={stage}
          busy={busy}
          reconnecting={reconnecting}
          cooldown={cooldown}
          draft={draft}
          onDraft={setDraft}
          onQuick={ask}
          onSubmit={() => {
            if (send(draft)) setDraft('')
          }}
          onRetry={retry}
          onClose={() => setOpen(false)}
        />
      )}
        <button
          ref={fab}
          type="button"
          onClick={() => (isOpen ? setOpen(false) : open())}
          aria-label={isOpen ? 'Sembunyikan chatbot' : 'Buka chatbot'}
          inert={isOpen && isSmall}
          className={`${isOpen ? 'max-sm:hidden' : ''} fab-ring fixed right-4 bottom-4 z-40 grid size-14 place-items-center rounded-full bg-linear-to-br from-hero-from to-hero-to text-white shadow-xl ring-4 ring-primary/25`}
        >
          <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5zM9 12h.01M13 12h.01M17 12h.01" />
          </svg>
        </button>
    </ChatActionsProvider>
  )
}
