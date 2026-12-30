import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ws } from 'msw'
import { describe, expect, it } from 'vitest'

import App from '../../App'
import { setupMockServer } from '../../test/mockServer'
import { safeUrl } from './SafeLink'

const server = setupMockServer()
const link = ws.link('*/ws/chat')

/** Ganti server chat: setiap pesan masuk dibalas dengan daftar event ini. */
function reply(...events: unknown[]) {
  server.use(
    link.addEventListener('connection', ({ client }) => {
      client.addEventListener('message', () => events.forEach((e) => client.send(JSON.stringify(e))))
    }),
  )
}

async function setup() {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByRole('button', { name: 'Buka chatbot' }))
  const dialog = within(screen.getByRole('dialog'))
  const ask = (text: string) => user.type(dialog.getByLabelText('Pesan'), `${text}{Enter}`)
  return { user, dialog, ask }
}

describe('chat mengambang', () => {
  it('mengalirkan jawaban dan menampilkan sumber', async () => {
    const { dialog, ask } = await setup()
    await ask('halo')
    expect(await dialog.findByText('Poin kedua')).toBeInTheDocument()
    expect(await dialog.findByRole('heading', { name: 'Sumber' })).toBeInTheDocument()
    expect(dialog.getByLabelText('Pesan')).toHaveValue('')
  })

  it.each([
    ['/error', /kunci API belum diisi/, false],
    ['/ratelimit', /Terlalu banyak permintaan/, true],
    ['/internal', /masalah di server/, true],
  ])('menampilkan error %s', async (command, text, retryable) => {
    const { dialog, ask } = await setup()
    await ask(command)
    expect(await dialog.findByRole('alert')).toHaveTextContent(text)
    expect(dialog.queryByRole('button', { name: 'Coba lagi' }) !== null).toBe(retryable)
  })

  it('coba lagi tidak menggandakan pertanyaan', async () => {
    const { user, dialog, ask } = await setup()
    await ask('/internal')
    await user.click(await dialog.findByRole('button', { name: 'Coba lagi' }))
    await dialog.findByRole('alert')
    expect(dialog.getAllByText('/internal')).toHaveLength(1)
  })

  it('koneksi putus di tengah jawaban menjadi error jaringan', async () => {
    server.use(
      link.addEventListener('connection', ({ client }) => {
        client.addEventListener('message', () => client.close())
      }),
    )
    const { dialog, ask } = await setup()
    await ask('halo')
    expect(await dialog.findByRole('alert')).toHaveTextContent('Tidak dapat terhubung')
  })

  it('tidak mengeksekusi HTML, memuat gambar, atau menautkan URL berbahaya', async () => {
    reply(
      {
        type: 'token',
        content:
          '<img src=x onerror=alert(1)><script>alert(1)</script>\n\n![a](https://jahat.example/p.png) [klik](javascript:alert(1)) [http](http://a.example) aman',
      },
      { type: 'sources', sources: [{ title: 'Sumber jahat', url: 'javascript:alert(1)', origin: 'web' }, { title: '<b>x</b>', url: '', origin: 'web' }] },
      { type: 'done' },
    )
    const { dialog, ask } = await setup()
    await ask('uji')
    await dialog.findByText('Sumber jahat')
    const root = screen.getByRole('dialog')
    expect(root.querySelector('img, script, a, b')).toBeNull()
    expect(dialog.getByText('<b>x</b>')).toBeInTheDocument()
  })

  it('sumber tanpa url tampil sebagai teks, yang ber-url sebagai tautan', async () => {
    reply(
      { type: 'token', content: 'jawab' },
      {
        type: 'sources',
        sources: [
          { title: 'Peraturan tarif', url: 'https://peraturan.example', origin: 'dokumen' },
          { title: 'Mesin rute Jabotrip', url: '', origin: 'graph' },
        ],
      },
      { type: 'done' },
    )
    const { dialog, ask } = await setup()
    await ask('tarif')
    expect(await dialog.findByRole('link', { name: 'Peraturan tarif' })).toHaveAttribute('href', 'https://peraturan.example')
    expect(dialog.getByText('Mesin rute Jabotrip').closest('a')).toBeNull()
  })

  it('tidak menampilkan blok Sumber bila daftarnya kosong', async () => {
    reply({ type: 'token', content: 'jawab' }, { type: 'sources', sources: [] }, { type: 'done' })
    const { dialog, ask } = await setup()
    await ask('halo')
    await dialog.findByText('jawab')
    await waitFor(() => expect(dialog.getByRole('log')).toHaveAttribute('aria-busy', 'false'))
    expect(dialog.queryByRole('heading', { name: 'Sumber' })).not.toBeInTheDocument()
  })

  it('membatasi input 1000 karakter dan tidak mengirim pesan kosong', async () => {
    const { dialog } = await setup()
    expect(dialog.getByLabelText('Pesan')).toHaveAttribute('maxlength', '1000')
    fireEvent.change(dialog.getByLabelText('Pesan'), { target: { value: '   ' } })
    expect(dialog.getByRole('button', { name: 'Kirim' })).toBeDisabled()
  })

  it('TransJakarta mengisi input tanpa mengirim; tombol tarif langsung mengirim', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'TransJakarta' }))
    expect(screen.getByLabelText('Pesan')).toHaveValue('Bagaimana naik TransJakarta dari ')
    expect(screen.getByRole('log')).not.toHaveTextContent('Bagaimana naik TransJakarta')

    await user.click(screen.getAllByRole('button', { name: 'Tanya tarif & jam operasional' })[0]!)
    expect(screen.getByRole('log')).toHaveTextContent('Berapa tarif dan jam operasional KRL')
  })

  it('Escape menutup panel dan mengembalikan fokus ke pemicu', async () => {
    const user = userEvent.setup()
    render(<App />)
    const trigger = screen.getByRole('button', { name: 'Bantuan Chatbot' })
    await user.click(trigger)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(trigger).toHaveFocus())
  })
})

describe('safeUrl', () => {
  it('hanya meloloskan https absolut', () => {
    expect(safeUrl('https://a.example')).toBe('https://a.example')
    for (const bad of ['http://a.example', 'javascript:alert(1)', '//a.example', '/x', 'data:text/html,x', undefined]) {
      expect(safeUrl(bad)).toBeNull()
    }
  })
})
