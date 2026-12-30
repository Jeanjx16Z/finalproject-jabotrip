import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { setupMockServer } from '../test/mockServer'
import { RouteSearch } from './RouteSearch'

setupMockServer()

describe('reset', () => {
  it('stasiun di peta bisa dibatalkan, dan reset mengosongkan form', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    const station = await screen.findByRole('button', { name: 'Stasiun Velodrome, LRT' }, { timeout: 4000 })

    await user.click(station)
    await user.click(screen.getByRole('button', { name: 'Batal' }))
    expect(screen.queryByRole('button', { name: 'Jadikan asal' })).not.toBeInTheDocument()

    await user.click(station)
    await user.click(station)
    expect(screen.queryByRole('button', { name: 'Jadikan asal' })).not.toBeInTheDocument()

    await user.click(station)
    await user.click(screen.getByRole('button', { name: 'Jadikan asal' }))
    const origin = () => screen.getByRole('combobox', { name: 'Lokasi awal' })
    expect(origin()).toHaveValue('Velodrome')
    await user.click(screen.getByRole('button', { name: 'Reset pencarian' }))
    expect(origin()).toHaveValue('')
  })
})

describe('diagram jalur', () => {
  it('pindah jalur, lalu stasiun yang diketuk mengisi form', async () => {
    const user = userEvent.setup()
    render(<RouteSearch />)
    await user.click(await screen.findByRole('button', { name: 'LRT Jakarta' }, { timeout: 4000 }))
    await user.click(screen.getByRole('button', { name: /^Velodrome/ }))
    await user.click(screen.getByRole('button', { name: 'Jadikan tujuan' }))
    expect(screen.getByRole('combobox', { name: 'Lokasi tujuan' })).toHaveValue('Velodrome')
    expect(screen.getByRole('combobox', { name: 'Lokasi awal' })).toHaveValue('')
  })
})
