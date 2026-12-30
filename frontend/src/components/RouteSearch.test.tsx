import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import type { Route } from '../api/types'
import { setupMockServer } from '../test/mockServer'
import { RouteSearch } from './RouteSearch'

const server = setupMockServer()

type User = ReturnType<typeof userEvent.setup>

/** Ketik di field stasiun lalu pilih saran yang namanya cocok. */
async function pick(user: User, field: string, query: string, option: RegExp) {
  await user.type(screen.getByRole('combobox', { name: field }), query)
  await user.click(await screen.findByRole('option', { name: option }))
}

async function fillAndSubmit(user: User, time = '07:30', origin = /Contoh Alfa.*KRL/) {
  await pick(user, 'Lokasi awal', 'alfa', origin)
  await pick(user, 'Lokasi tujuan', 'beta', /Contoh Beta/)
  fireEvent.change(screen.getByLabelText('Jam berangkat'), { target: { value: time } })
  await user.click(screen.getByRole('button', { name: 'Cari Rute & Estimasi' }))
}

/** Stasiun contoh dengan moda tertentu, karena saran kini mengikuti tab. */
const stationsOf = (mode: string) =>
  http.get('/api/stations', ({ request }) => {
    const q = new URL(request.url).searchParams.get('q')!.toLowerCase()
    return HttpResponse.json(
      ['Alfa', 'Beta']
        .map((n) => ({ id: `mock-${n.toLowerCase()}`, name: `Contoh ${n}`, mode, lines: [] }))
        .filter((x) => x.name.toLowerCase().includes(q)),
    )
  })

describe('autocomplete stasiun', () => {
  it('menampilkan saran dan menetapkan pilihan dengan klik', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    await pick(user, 'Lokasi awal', 'beta', /Contoh Beta/)
    expect(screen.getByRole('combobox', { name: 'Lokasi awal' })).toHaveValue('Contoh Beta')
    expect(screen.getByText(/KRL · Jalur Contoh 1, Jalur Contoh 2/)).toBeInTheDocument()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('stasiun senama dibedakan lewat moda', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    await user.type(screen.getByRole('combobox', { name: 'Lokasi awal' }), 'alfa')
    const options = await screen.findAllByRole('option')
    expect(options).toHaveLength(2)
    expect(options.map((o) => o.textContent).join('|')).toMatch(/KRL.*\|.*MRT/)
  })

  it('bisa dioperasikan dengan keyboard tanpa mengirim form', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    const input = screen.getByRole('combobox', { name: 'Lokasi awal' })
    await user.type(input, 'beta')
    await screen.findByRole('option', { name: /Contoh Beta/ })
    await user.keyboard('{ArrowDown}{Enter}')
    expect(input).toHaveValue('Contoh Beta')
    expect(screen.queryByText('Hasil Pencarian')).not.toBeInTheDocument() // Enter hanya memilih saran
  })

  it('Escape menutup daftar saran', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    await user.type(screen.getByRole('combobox', { name: 'Lokasi awal' }), 'alfa')
    await screen.findByRole('listbox')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('menampilkan pesan bila stasiun tidak ditemukan', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    await user.type(screen.getByRole('combobox', { name: 'Lokasi awal' }), 'zzzz')
    expect(await screen.findByText(/Stasiun tidak ditemukan\. Coba kata kunci lain/)).toBeInTheDocument()
  })

  it('menampilkan pesan bila pencarian saran gagal', async () => {
    server.use(http.get('/api/stations', () => HttpResponse.error()))
    const user = userEvent.setup()
    render(<RouteSearch />)
    await user.type(screen.getByRole('combobox', { name: 'Lokasi awal' }), 'alfa')
    expect(await screen.findByText(/Tidak dapat terhubung ke server/)).toBeInTheDocument()
  })

  it('tidak mencari untuk kurang dari 2 huruf', async () => {
    let calls = 0
    server.use(http.get('/api/stations', () => (calls++, HttpResponse.json([]))))
    const user = userEvent.setup()
    render(<RouteSearch popularRoutes={[]} />)
    await user.type(screen.getByRole('combobox', { name: 'Lokasi awal' }), 'a')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(calls).toBe(0)
  })
})

describe('validasi form', () => {
  it('meminta stasiun dipilih dari daftar saran', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    await user.type(screen.getByRole('combobox', { name: 'Lokasi awal' }), 'alfa') // diketik tapi tidak dipilih
    await user.click(screen.getByRole('button', { name: 'Cari Rute & Estimasi' }))
    expect(screen.getByText('Pilih stasiun asal dari daftar saran.')).toBeInTheDocument()
    expect(screen.getByText('Pilih stasiun tujuan dari daftar saran.')).toBeInTheDocument()
    expect(screen.queryByText('Hasil Pencarian')).not.toBeInTheDocument()
  })

  it('mengubah teks setelah memilih membatalkan pilihan', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    await pick(user, 'Lokasi awal', 'beta', /Contoh Beta/)
    await user.type(screen.getByRole('combobox', { name: 'Lokasi awal' }), 'x')
    await user.click(screen.getByRole('button', { name: 'Cari Rute & Estimasi' }))
    expect(screen.getByText('Pilih stasiun asal dari daftar saran.')).toBeInTheDocument()
  })

  it('menolak asal sama dengan tujuan', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    await pick(user, 'Lokasi awal', 'beta', /Contoh Beta/)
    await pick(user, 'Lokasi tujuan', 'beta', /Contoh Beta/)
    await user.click(screen.getByRole('button', { name: 'Cari Rute & Estimasi' }))
    expect(screen.getByText('Stasiun asal dan tujuan tidak boleh sama.')).toBeInTheDocument()
  })

  it('menolak jam berangkat kosong', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    await pick(user, 'Lokasi awal', 'alfa', /Contoh Alfa.*KRL/)
    await pick(user, 'Lokasi tujuan', 'beta', /Contoh Beta/)
    fireEvent.change(screen.getByLabelText('Jam berangkat'), { target: { value: '' } })
    await user.click(screen.getByRole('button', { name: 'Cari Rute & Estimasi' }))
    expect(screen.getByText('Isi jam berangkat.')).toBeInTheDocument()
  })
})

describe('form dan kontrol', () => {
  it('tombol tukar menukar asal dan tujuan', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    await pick(user, 'Lokasi awal', 'alfa', /Contoh Alfa.*KRL/)
    await pick(user, 'Lokasi tujuan', 'beta', /Contoh Beta/)
    await user.click(screen.getByRole('button', { name: 'Tukar lokasi awal dan tujuan' }))
    expect(screen.getByRole('combobox', { name: 'Lokasi awal' })).toHaveValue('Contoh Beta')
    expect(screen.getByRole('combobox', { name: 'Lokasi tujuan' })).toHaveValue('Contoh Alfa')
  })

  it('moda terpilih dikirim ke API, dan TransJakarta belum bisa dipilih', async () => {
    let body: unknown
    server.use(
      http.post('/api/routes', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ routes: [] })
      }),
    )
    const user = userEvent.setup()
    render(<RouteSearch />)
    expect(screen.getByRole('radio', { name: 'Semua' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'TransJakarta' })).toBeDisabled()
    server.use(stationsOf('mrt'))
    await user.click(screen.getByRole('radio', { name: 'MRT' }))
    expect(screen.getByRole('radio', { name: 'MRT' })).toBeChecked()
    await fillAndSubmit(user, '21:15', /Contoh Alfa/)
    await screen.findByText('Hasil Pencarian')
    expect(body).toEqual({ origin_id: 'mock-alfa', destination_id: 'mock-beta', depart_at: '21:15', mode: 'mrt_lrt' })
  })
})

describe('saran stasiun mengikuti tab moda', () => {
  const station = (mode: string) => ({ id: mode, name: `Halte ${mode}`, mode, lines: [] })

  it('hanya menyarankan stasiun moda terpilih dan mengosongkan pilihan moda lain', async () => {
    server.use(http.get('/api/stations', () => HttpResponse.json(['krl', 'mrt', 'lrt'].map(station))))
    const user = userEvent.setup()
    render(<RouteSearch />)
    const input = screen.getByRole('combobox', { name: 'Lokasi awal' })

    await user.click(screen.getByRole('radio', { name: 'MRT' }))
    await user.type(input, 'Halte')
    expect(await screen.findByRole('option', { name: /Halte mrt/ })).toBeInTheDocument()
    expect(screen.getAllByRole('option')).toHaveLength(1)
    await user.click(screen.getByRole('option'))

    await user.click(screen.getByRole('radio', { name: 'Semua' }))
    expect(input).toHaveValue('Halte mrt')
    await user.click(screen.getByRole('radio', { name: 'KRL' }))
    expect(input).toHaveValue('')
  })
})

describe('rute dengan jalan kaki', () => {
  it('menulis "Jalan kaki" tanpa kode moda, dan garisnya terbagi per ruas', async () => {
    const step = (mode: string, line: string, from: string, to: string) => ({ from, to, mode, line, duration_min: 10 })
    server.use(
      http.post('/api/routes', () =>
        HttpResponse.json({
          routes: [
            {
              labels: ['tercepat'],
              modes: ['mrt', 'krl'],
              depart_at: '07:30',
              arrive_at: '08:00',
              duration_min: 30,
              transfers: 1,
              fare_idr: 3000,
              is_estimate: true,
              steps: [step('mrt', 'MRT A', 'A', 'B'), step('transfer', 'Jalan kaki', 'B', 'C'), step('krl', 'KRL B', 'C', 'D')],
            },
          ],
        }),
      ),
    )
    const user = userEvent.setup()
    const { container } = render(<RouteSearch />)
    await fillAndSubmit(user)
    await user.click(await screen.findByRole('button', { name: /Lihat detail langkah/ }))
    expect(container.textContent).toContain('Jalan kaki: B → C')
    expect(container.textContent).not.toMatch(/transfer jalan kaki/i)
    expect([...container.querySelectorAll('[data-leg]')].map((e) => e.getAttribute('data-leg'))).toEqual(['mrt', 'transfer', 'krl'])
  })
})

describe('filter MRT/LRT dan simpan rute', () => {
  const route = (mode: string): Route => ({
    labels: ['tercepat'],
    modes: [mode],
    depart_at: '07:30',
    arrive_at: '08:00',
    duration_min: 30,
    transfers: 0,
    fare_idr: 3000,
    is_estimate: true,
    steps: [{ from: 'A', to: 'B', mode, line: 'Jalur', duration_min: 30 }],
  })

  it('tab LRT hanya menampilkan rute LRT, dan rute bisa disimpan lalu dibatalkan', async () => {
    localStorage.clear()
    server.use(http.post('/api/routes', () => HttpResponse.json({ routes: [route('mrt'), route('lrt')] })))
    const user = userEvent.setup()
    server.use(stationsOf('lrt'))
    render(<RouteSearch />)
    await user.click(screen.getByRole('radio', { name: 'LRT' }))
    await fillAndSubmit(user, '07:30', /Contoh Alfa/)
    const list = await screen.findByRole('list', { name: 'Alternatif rute' })
    expect(within(list).getAllByRole('button', { name: /Simpan rute/ })).toHaveLength(1)

    await user.click(within(list).getByRole('button', { name: /Simpan rute/ }))
    expect(screen.getByRole('region', { name: 'Rute tersimpan' })).toHaveTextContent('Contoh Alfa ke Contoh Beta')
    expect(localStorage.getItem('jt-fav')).toContain('mock-alfa')

    await user.click(within(list).getByRole('button', { name: /Tersimpan/ }))
    expect(screen.queryByRole('region', { name: 'Rute tersimpan' })).not.toBeInTheDocument()
  })
})

describe('hasil pencarian', () => {
  it('menampilkan kartu rute lengkap dengan label, jam, durasi, dan tarif berlabel estimasi', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    await fillAndSubmit(user)

    const list = await screen.findByRole('list', { name: 'Alternatif rute' })
    // Fokus dipindah lewat useEffect, bisa sesaat setelah daftar muncul
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Hasil Pencarian' })).toHaveFocus())
    const first = within(list).getAllByRole('listitem')[0]!
    expect(first).toHaveTextContent('Tercepat')
    expect(first).toHaveTextContent('Paling sedikit transit')
    expect(first).toHaveTextContent('07:30 → 08:00')
    expect(first).toHaveTextContent('30 mnt · 0 transit')
    expect(first).toHaveTextContent('Rp 3.000')
    expect(first).toHaveTextContent('estimasi')
  })

  it('detail langkah dapat dibuka dan ditutup', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    await fillAndSubmit(user)
    const toggle = (await screen.findAllByRole('button', { name: /Lihat detail langkah/ }))[0]!
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(toggle)
    expect(screen.getByText(/Contoh Alfa → Contoh Beta/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Sembunyikan detail langkah/ }))
    expect(screen.queryByText(/Contoh Alfa → Contoh Beta/)).not.toBeInTheDocument()
  })

  it('menandai tiba setelah tengah malam', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    await fillAndSubmit(user, '23:50')
    const list = await screen.findByRole('list', { name: 'Alternatif rute' })
    const [first, second] = within(list).getAllByRole('listitem')
    expect(first).toHaveTextContent('23:50 → 00:20 (+1 hari)')
    expect(second).toHaveTextContent('23:50 → 00:35 (+1 hari)')
  })

  it('menampilkan kondisi loading lalu hasil', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    server.use(
      http.post('/api/routes', async () => {
        await gate
        return HttpResponse.json({ routes: [] })
      }),
    )
    const user = userEvent.setup()
    render(<RouteSearch />)
    await fillAndSubmit(user)
    expect(await screen.findByRole('status', { name: 'Mencari rute' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mencari rute…' })).toBeDisabled()
    release()
    expect(await screen.findByText('Rute tidak ditemukan')).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: 'Mencari rute' })).not.toBeInTheDocument()
  })

  it('NO_ROUTE ditampilkan sebagai keadaan kosong, bukan error', async () => {
    server.use(http.post('/api/routes', () => HttpResponse.json({ error: { code: 'NO_ROUTE', message: 'x' } }, { status: 404 })))
    const user = userEvent.setup()
    render(<RouteSearch />)
    await fillAndSubmit(user)
    expect(await screen.findByText('Rute tidak ditemukan')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Coba lagi' })).not.toBeInTheDocument()
  })

  it('error server menampilkan pesan Indonesia dan tombol coba lagi yang berfungsi', async () => {
    let attempt = 0
    server.use(
      http.post('/api/routes', () =>
        ++attempt === 1
          ? HttpResponse.json({ error: { code: 'INTERNAL', message: 'Traceback (most recent call last)...' } }, { status: 500 })
          : HttpResponse.json({ routes: [] }),
      ),
    )
    const user = userEvent.setup()
    render(<RouteSearch />)
    await fillAndSubmit(user)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Terjadi masalah di server')
    expect(alert).not.toHaveTextContent('Traceback') // pesan mentah server tidak ditampilkan
    await user.click(within(alert).getByRole('button', { name: 'Coba lagi' }))
    expect(await screen.findByText('Rute tidak ditemukan')).toBeInTheDocument()
    expect(attempt).toBe(2)
  })

  it('RATE_LIMITED menampilkan pesan tunggu', async () => {
    server.use(http.post('/api/routes', () => HttpResponse.json({ error: { code: 'RATE_LIMITED', message: 'x' } }, { status: 429 })))
    const user = userEvent.setup()
    render(<RouteSearch />)
    await fillAndSubmit(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('Terlalu banyak permintaan')
  })

  it('teks berbahaya dari server dirender sebagai teks, bukan HTML', async () => {
    const payload = '<img src=x onerror="alert(1)"><script>alert(2)</script>'
    const evil: Route = {
      labels: ['tercepat'],
      modes: [payload],
      depart_at: '07:30',
      arrive_at: '08:00',
      duration_min: 30,
      transfers: 0,
      fare_idr: 3000,
      is_estimate: true,
      steps: [{ from: payload, to: payload, mode: payload, line: payload, duration_min: 30 }],
    }
    server.use(http.post('/api/routes', () => HttpResponse.json({ routes: [evil] })))
    const user = userEvent.setup()
    render(<RouteSearch />)
    await fillAndSubmit(user)
    await user.click((await screen.findAllByRole('button', { name: /Lihat detail langkah/ }))[0]!)
    // Logo moda di form memang <img>, jadi periksa bagian hasil saja
    expect(screen.getByRole('region', { name: 'Hasil Pencarian' }).querySelector('img, script')).toBeNull()
    expect(document.querySelector('script, [onerror], img[src="x"]')).toBeNull()
    expect(screen.getAllByText(/<img src=x/).length).toBeGreaterThan(0)
  })
})
