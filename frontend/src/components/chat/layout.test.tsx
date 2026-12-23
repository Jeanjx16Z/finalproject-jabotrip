import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ChatProvider } from './ChatProvider'

async function openChat(small: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches: small }))
  render(
    <ChatProvider>
      <button>di belakang</button>
    </ChatProvider>,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Buka chatbot' }))
  return screen.getByText('di belakang').parentElement!
}

describe('chat di layar kecil', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('menonaktifkan halaman di belakang panel layar penuh', async () => {
    const page = await openChat(true)
    expect(page).toHaveAttribute('inert')
    await userEvent.click(screen.getByRole('button', { name: 'Tutup chat' }))
    expect(page).not.toHaveAttribute('inert')
  })

  it('membiarkan halaman tetap aktif di layar lebar', async () => {
    expect(await openChat(false)).not.toHaveAttribute('inert')
  })
})
