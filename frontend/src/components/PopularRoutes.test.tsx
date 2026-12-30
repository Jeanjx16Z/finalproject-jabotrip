import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'

import { ChatActionsProvider } from '../context/ChatActions'
import type { PopularRoute } from '../lib/popularRoutes'
import { MOCK_POPULAR_ROUTES } from '../mocks/popularRoutes'
import { setupMockServer } from '../test/mockServer'
import { FareInfo } from './FareInfo'
import { PopularRoutes } from './PopularRoutes'
import { RouteSearch } from './RouteSearch'

const server = setupMockServer()

describe('PopularRoutes', () => {
  it('menampilkan rute yang stasiunnya ditemukan dan menyembunyikan yang tidak', async () => {
    render(<PopularRoutes onPick={() => {}} routes={MOCK_POPULAR_ROUTES} />)
    expect(await screen.findByRole('heading', { name: 'Rute Komuter Populer' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Contoh Alfa → Contoh Beta/ })).toBeInTheDocument()
    expect(screen.queryByText(/Stasiun Hantu/)).not.toBeInTheDocument()
  })

  it('subjudul diturunkan dari moda stasiun asli', async () => {
    render(<PopularRoutes onPick={() => {}} routes={MOCK_POPULAR_ROUTES} />)
    expect(await screen.findByRole('button', { name: /Contoh Beta → Contoh Gamma.*KRL \+ MRT/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Contoh Alfa → Contoh Beta.*KRL/ })).toBeInTheDocument()
  })

  it('mengirim stasiun hasil pencocokan saat diklik', async () => {
    const onPick = vi.fn()
    const user = userEvent.setup()
    render(<PopularRoutes onPick={onPick} routes={MOCK_POPULAR_ROUTES} />)
    await user.click(await screen.findByRole('button', { name: /Contoh Alfa → Contoh Beta/ }))
    expect(onPick).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'mock-alfa', mode: 'krl' }), // bukan "mock-alfa-mrt" yang senama
      expect.objectContaining({ id: 'mock-beta' }),
    )
  })

  it('tidak menampilkan apa pun bila semua stasiun tidak ditemukan', async () => {
    const routes: PopularRoute[] = [
      { kind: 'search', id: 'x', origin: { name: 'Tidak Ada' }, destination: { name: 'Juga Tidak Ada' } },
      { kind: 'chat', id: 'c', title: 'A → B', caption: 'Bus', question: 'Tanya?' },
    ]
    const { container } = render(<PopularRoutes onPick={() => {}} routes={routes} />)
    await new Promise((r) => setTimeout(r, 50))
    expect(container).toBeEmptyDOMElement() // rute chat saja tidak cukup untuk menampilkan bagian ini
  })

  it('menyembunyikan bagian ini tanpa error bila server gagal', async () => {
    server.use(http.get('/api/stations', () => HttpResponse.error()))
    const { container } = render(<PopularRoutes onPick={() => {}} routes={MOCK_POPULAR_ROUTES} />)
    await new Promise((r) => setTimeout(r, 50))
    expect(container).toBeEmptyDOMElement()
  })

  it('tidak mencari nama yang sama dua kali', async () => {
    const queries: string[] = []
    server.use(
      http.get('/api/stations', ({ request }) => {
        queries.push(new URL(request.url).searchParams.get('q') ?? '')
        return HttpResponse.json([])
      }),
    )
    const routes: PopularRoute[] = [
      { kind: 'search', id: 'a', origin: { name: 'Depok' }, destination: { name: 'Bogor' } },
      { kind: 'search', id: 'b', origin: { name: 'Depok' }, destination: { name: 'Bekasi' } },
    ]
    render(<PopularRoutes onPick={() => {}} routes={routes} />)
    await new Promise((r) => setTimeout(r, 50))
    expect(queries.sort()).toEqual(['Bekasi', 'Bogor', 'Depok'])
  })

  it('tombol rute chat nonaktif tanpa chat, dan memanggil ask bila chat tersedia', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<PopularRoutes onPick={() => {}} routes={MOCK_POPULAR_ROUTES} />)
    expect(await screen.findByRole('button', { name: /Contoh Utara/ })).toBeDisabled()
    unmount()

    const ask = vi.fn()
    render(
      <ChatActionsProvider value={{ ask }}>
        <PopularRoutes onPick={() => {}} routes={MOCK_POPULAR_ROUTES} />
      </ChatActionsProvider>,
    )
    const btn = await screen.findByRole('button', { name: /Contoh Utara/ })
    expect(btn).toBeEnabled()
    await user.click(btn)
    expect(ask).toHaveBeenCalledWith('Bagaimana naik bus contoh dari Utara ke Selatan?')
  })
})

describe('klik rute populer pada RouteSearch', () => {
  it('mengisi form dan langsung menampilkan hasil', async () => {
    const user = userEvent.setup()
    render(<RouteSearch popularRoutes={MOCK_POPULAR_ROUTES} />)
    await user.click(await screen.findByRole('button', { name: /Contoh Beta → Contoh Gamma/ }))

    expect(screen.getByRole('combobox', { name: 'Lokasi awal' })).toHaveValue('Contoh Beta')
    expect(screen.getByRole('combobox', { name: 'Lokasi tujuan' })).toHaveValue('Contoh Gamma')
    expect(await screen.findByRole('list', { name: 'Alternatif rute' })).toBeInTheDocument()
  })

  it('rute tanpa hasil menampilkan keadaan kosong', async () => {
    const user = userEvent.setup()
    render(<RouteSearch popularRoutes={MOCK_POPULAR_ROUTES} />)
    await user.click(await screen.findByRole('button', { name: /Contoh Sepi → Contoh Alfa/ }))
    expect(await screen.findByText('Rute tidak ditemukan')).toBeInTheDocument()
  })

  it('memilih rute populer lain menimpa pilihan sebelumnya, termasuk moda', async () => {
    const user = userEvent.setup()
    render(<RouteSearch popularRoutes={MOCK_POPULAR_ROUTES} />)
    await user.click(await screen.findByRole('radio', { name: 'KRL' }))
    await user.click(await screen.findByRole('button', { name: /Contoh Alfa → Contoh Beta/ }))
    await screen.findByRole('list', { name: 'Alternatif rute' })
    await user.click(screen.getByRole('button', { name: /Contoh Gamma → Contoh Delta/ }))
    expect(screen.getByRole('combobox', { name: 'Lokasi awal' })).toHaveValue('Contoh Gamma')
    expect(screen.getByRole('radio', { name: 'Semua' })).toBeChecked()
  })
})

describe('FareInfo', () => {
  it('setiap angka tarif punya tautan sumber, dan tarif mockup tanpa sumber tidak dipakai', () => {
    render(<FareInfo />)
    for (const li of screen.getAllByRole('listitem')) {
      if (/Rp/.test(li.textContent ?? '')) expect(within(li).getByRole('link', { name: 'Sumber' })).toBeInTheDocument()
    }
    expect(document.body.textContent).not.toMatch(/3\.500|05\.00|04\.00/)
  })

  it('menampilkan empat moda dengan tombol nonaktif tanpa chat', () => {
    render(<FareInfo />)
    const items = screen.getAllByRole('listitem')
    expect(items.map((li) => within(li).getByRole('heading').textContent)).toEqual([
      'KRL Commuter Line',
      'TransJakarta',
      'MRT Jakarta',
      'LRT Jakarta',
    ])
    for (const b of screen.getAllByRole('button')) expect(b).toBeDisabled()
  })

  it('bertanya ke chatbot sesuai moda yang dipilih', async () => {
    const ask = vi.fn()
    const user = userEvent.setup()
    render(
      <ChatActionsProvider value={{ ask }}>
        <FareInfo />
      </ChatActionsProvider>,
    )
    const mrt = screen.getByRole('heading', { name: 'MRT Jakarta' }).closest('li')!
    await user.click(within(mrt).getByRole('button'))
    expect(ask).toHaveBeenCalledWith('Berapa tarif dan jam operasional MRT Jakarta?')
  })
})
