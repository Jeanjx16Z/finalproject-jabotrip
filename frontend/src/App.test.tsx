import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import App from './App'

/** Stub fetch agar test tidak butuh backend. */
function stubHealth(body: unknown, ok = true) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok, status: ok ? 200 : 500, json: async () => body }))
}

const SEHAT = { status: 'ok', llm_configured: true, exa_configured: true, index_ready: true }

describe('kerangka aplikasi', () => {
  it('menampilkan judul, navigasi, dan footer disclaimer estimasi', async () => {
    stubHealth(SEHAT)
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Keliling Jabodetabek')
    expect(screen.getByRole('navigation', { name: 'Navigasi utama' })).toBeInTheDocument()
    expect(within(screen.getByRole('contentinfo')).getByText(/bukan jadwal real-time/i)).toBeInTheDocument()
  })

  it('tidak menampilkan notifikasi bila server sehat', async () => {
    stubHealth(SEHAT)
    render(<App />)
    await act(async () => {}) // tunggu fetch health selesai diproses
    expect(fetch).toHaveBeenCalledWith('/api/health', expect.anything())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('menampilkan pesan konfigurasi bila API key belum diisi', async () => {
    stubHealth({ ...SEHAT, llm_configured: false })
    render(<App />)
    expect(await screen.findByRole('status')).toHaveTextContent(/kunci API Google belum diisi/i)
  })

  it('menampilkan pesan bila indeks dokumen belum siap', async () => {
    stubHealth({ ...SEHAT, index_ready: false })
    render(<App />)
    expect(await screen.findByRole('status')).toHaveTextContent(/indeks dokumen belum siap/i)
  })

  it('menampilkan alert bila server tidak terjangkau', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network')))
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent(/belum dapat dihubungi/i)
  })

  it('menolak respons health yang tidak sesuai kontrak', async () => {
    stubHealth({ status: 'ok', llm_configured: 'ya' })
    render(<App />)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })

  it('memanggil URL relatif /api/health', async () => {
    stubHealth(SEHAT)
    render(<App />)
    await act(async () => {})
    expect(fetch).toHaveBeenCalledWith('/api/health', expect.anything())
  })
})

describe('dark mode', () => {
  it('berganti tema dan menyimpan pilihan', async () => {
    stubHealth(SEHAT)
    render(<App />)
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Aktifkan mode gelap' }))
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('jabotrip-theme')).toBe('dark')

    await user.click(screen.getByRole('button', { name: 'Aktifkan mode terang' }))
    expect(document.documentElement).not.toHaveClass('dark')
    expect(localStorage.getItem('jabotrip-theme')).toBe('light')
  })
})
