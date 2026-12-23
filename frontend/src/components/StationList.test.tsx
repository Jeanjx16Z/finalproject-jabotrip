import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { setupMockServer } from '../test/mockServer'
import { StationList } from './StationList'

const server = setupMockServer()
const station = (id: string, name: string, mode: string) => ({ id, name, mode, lines: [] })

describe('daftar stasiun', () => {
  it('mengelompokkan stasiun dari API per moda', async () => {
    server.use(http.get('/api/stations', () => HttpResponse.json([station('a', 'Satu', 'mrt'), station('b', 'Dua', 'lrt')])))
    render(<StationList />)
    const mrt = await screen.findByRole('list', { name: 'Stasiun MRT' })
    expect(within(mrt).getByText('Satu')).toBeInTheDocument()
    expect(within(mrt).queryByText('Dua')).not.toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Stasiun LRT' })).toHaveTextContent('Dua')
  })

  it('bisa dimuat ulang setelah gagal', async () => {
    server.use(http.get('/api/stations', () => HttpResponse.error(), { once: true }))
    render(<StationList />)
    await userEvent.click(await screen.findByRole('button', { name: 'Muat ulang daftar' }))
    expect((await screen.findAllByRole('listitem')).length).toBeGreaterThan(0)
  })
})
