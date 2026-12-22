import { useCallback, useEffect, useRef, useState } from 'react'

import type { AnyErrorCode } from '../api/errors'
import { parseServerMessage } from '../api/guards'
import { CHAT_MAX_LENGTH, type ChatSource, type ChatStage } from '../api/types'
import { COOLDOWN_SECONDS, useCooldown } from './useCooldown'

/**
 * Batas diam: diulang setiap ada event, jadi jawaban panjang yang terus mengalir tidak terpotong.
 * Harus lebih besar dari TIMEOUT_S (60 s) di backend/app/agent.py, supaya error dari server sempat tiba.
 */
const IDLE_TIMEOUT_MS = 70_000
/** Jeda sambung ulang bila koneksi gagal terbuka. Habis daftar ini, giliran dianggap gagal. */
const RECONNECT_DELAYS_MS = [1000, 2000, 4000]

export type ChatItem =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'bot'; text: string; sources: ChatSource[]; pending: boolean; error?: AnyErrorCode }

type BotItem = Extract<ChatItem, { role: 'bot' }>

/** UUID v4. crypto.randomUUID tidak tersedia di http selain localhost (mis. uji dari HP lewat LAN). */
function uuid(): string {
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6]! & 0x0f) | 0x40
  b[8] = (b[8]! & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Percakapan lewat WebSocket /ws/chat. Riwayat hanya di memori. Satu giliran dalam satu waktu. */
export function useChat() {
  const [items, setItems] = useState<ChatItem[]>([])
  const [stage, setStage] = useState<ChatStage | null>(null)
  const [busy, setBusy] = useState(false)
  const [sessionId] = useState(uuid)
  const socket = useRef<WebSocket | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const turn = useRef<number | null>(null) // id balon jawaban yang sedang berjalan
  const nextId = useRef(0)
  const backoff = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [reconnecting, setReconnecting] = useState(false)
  const [cooldown, startCooldown] = useCooldown()
  const blockedUntil = useRef(0)

  const update = useCallback((change: (item: BotItem) => BotItem) => {
    const id = turn.current
    setItems((list) => list.map((m) => (m.id === id && m.role === 'bot' ? change(m) : m)))
  }, [])

  const finish = useCallback(
    (error?: AnyErrorCode) => {
      if (turn.current === null) return
      update((m) => ({ ...m, pending: false, error }))
      turn.current = null
      clearTimeout(timer.current)
      clearTimeout(backoff.current)
      setReconnecting(false)
      if (error === 'RATE_LIMITED') {
        blockedUntil.current = Date.now() + COOLDOWN_SECONDS * 1000
        startCooldown()
      }
      setStage(null)
      setBusy(false)
    },
    [startCooldown, update],
  )

  /** Lepas socket lama agar event yang terlambat tidak masuk ke giliran berikutnya. */
  const drop = useCallback(() => {
    const ws = socket.current
    socket.current = null
    ws?.close()
  }, [])

  const arm = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      drop()
      finish('TIMEOUT')
    }, IDLE_TIMEOUT_MS)
  }, [drop, finish])

  /** Kirim satu pertanyaan. false bila ditolak (kosong, terlalu panjang, masih menunggu, atau sedang jeda). */
  const send = useCallback(
    (raw: string): boolean => {
      const content = raw.trim()
      if (!content || content.length > CHAT_MAX_LENGTH || turn.current !== null) return false
      if (Date.now() < blockedUntil.current) return false

      const userId = nextId.current++
      const botId = nextId.current++
      turn.current = botId
      setBusy(true)
      setItems((list) => [
        ...list,
        { id: userId, role: 'user', text: content },
        { id: botId, role: 'bot', text: '', sources: [], pending: true },
      ])
      arm()

      const payload = JSON.stringify({ type: 'message', session_id: sessionId, content })
      if (socket.current?.readyState === WebSocket.OPEN) {
        socket.current.send(payload)
        return true
      }

      drop()
      const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/chat`
      const connect = (attempt: number) => {
        const ws = new WebSocket(url)
        socket.current = ws
        let sent = false
        ws.onopen = () => {
          if (socket.current !== ws) return
          sent = true
          setReconnecting(false)
          ws.send(payload)
        }
        ws.onmessage = (event: MessageEvent) => {
          if (socket.current !== ws || turn.current === null) return
          const msg = parseServerMessage(event.data)
          if (!msg) return
          arm()
          if (msg.type === 'status') setStage(msg.stage)
          else if (msg.type === 'token') update((m) => ({ ...m, text: m.text + msg.content }))
          else if (msg.type === 'sources') update((m) => ({ ...m, sources: msg.sources }))
          else if (msg.type === 'done') finish()
          else finish(msg.code)
        }
        ws.onclose = () => {
          if (socket.current !== ws) return
          socket.current = null
          if (turn.current === null) return // putus saat diam: disambung lagi pada pesan berikutnya
          const delay = RECONNECT_DELAYS_MS[attempt]
          // Sambung ulang hanya bila pesan BELUM terkirim, agar pertanyaan tidak diproses dua kali
          if (sent || delay === undefined) return finish('NETWORK')
          setReconnecting(true)
          backoff.current = setTimeout(() => connect(attempt + 1), delay)
        }
      }
      connect(0)
      return true
    },
    [arm, drop, finish, sessionId, update],
  )

  /** Ulangi pertanyaan yang gagal: buang pasangan lama, lalu kirim lagi. */
  const retry = useCallback(
    (botId: number) => {
      if (turn.current !== null) return
      const at = items.findIndex((m) => m.id === botId)
      const question = items[at - 1]
      if (question?.role !== 'user') return
      setItems((list) => list.filter((m) => m.id !== botId && m.id !== question.id))
      send(question.text)
    },
    [items, send],
  )

  useEffect(
    () => () => {
      clearTimeout(timer.current)
      clearTimeout(backoff.current)
      drop()
    },
    [drop],
  )

  return { items, stage, busy, reconnecting, cooldown, send, retry }
}
