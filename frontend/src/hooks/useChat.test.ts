import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useChat } from './useChat'

class FakeSocket {
  static OPEN = 1
  static all: FakeSocket[] = []
  readyState = 0
  sent: string[] = []
  onopen?: () => void
  onclose?: () => void
  onmessage?: (e: { data: string }) => void
  constructor() {
    FakeSocket.all.push(this)
  }
  send(data: string) {
    this.sent.push(data)
  }
  close() {}
  open() {
    this.readyState = 1
    this.onopen?.()
  }
}

const last = () => FakeSocket.all.at(-1)!
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

function start() {
  const hook = renderHook(() => useChat())
  act(() => void hook.result.current.send('halo'))
  return hook
}
const answer = (hook: ReturnType<typeof start>) => hook.result.current.items.at(-1)

beforeEach(() => {
  FakeSocket.all = []
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', FakeSocket)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('reconnect dan rate limit', () => {
  it('menyambung ulang dan mengirim pesan tepat sekali', () => {
    const hook = start()
    act(() => last().onclose?.())
    expect(hook.result.current.reconnecting).toBe(true)
    wait(1000)
    act(() => last().open())
    expect(FakeSocket.all).toHaveLength(2)
    expect(FakeSocket.all.flatMap((s) => s.sent)).toHaveLength(1)
    expect(hook.result.current.reconnecting).toBe(false)
  })

  it('menyerah setelah tiga kali sambung ulang', () => {
    const hook = start()
    for (const delay of [1000, 2000, 4000]) {
      act(() => last().onclose?.())
      wait(delay)
    }
    act(() => last().onclose?.())
    expect(FakeSocket.all).toHaveLength(4)
    expect(answer(hook)).toMatchObject({ error: 'NETWORK', pending: false })
  })

  it('tidak mengirim ulang pesan yang sudah terkirim', () => {
    const hook = start()
    act(() => last().open())
    act(() => last().onclose?.())
    wait(10_000)
    expect(FakeSocket.all).toHaveLength(1)
    expect(answer(hook)).toMatchObject({ error: 'NETWORK' })
  })

  it('masih menunggu setelah 60 detik diam, lalu menyerah di 70 detik', () => {
    const hook = start()
    act(() => last().open())
    wait(60_000)
    expect(answer(hook)).toMatchObject({ pending: true })
    wait(10_000)
    expect(answer(hook)).toMatchObject({ error: 'TIMEOUT', pending: false })
  })

  it('menahan pengiriman selama 10 detik setelah RATE_LIMITED', () => {
    const hook = start()
    act(() => last().open())
    act(() => last().onmessage?.({ data: '{"type":"error","code":"RATE_LIMITED","message":"x"}' }))
    let accepted = true
    act(() => void (accepted = hook.result.current.send('lagi')))
    expect(accepted).toBe(false)
    for (let i = 0; i < 10; i++) wait(1000)
    expect(hook.result.current.cooldown).toBe(0)
    act(() => void (accepted = hook.result.current.send('lagi')))
    expect(accepted).toBe(true)
  })
})
