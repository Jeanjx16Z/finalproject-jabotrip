import { describe, expect, it } from 'vitest'

import { arrivalDayOffset, formatRupiah, isValidHHMM, modeLabel, nowHHMM } from './format'

describe('format', () => {
  it('formatRupiah memakai pemisah ribuan Indonesia tanpa desimal', () => {
    expect(formatRupiah(3000)).toBe('Rp 3.000')
    expect(formatRupiah(0)).toBe('Rp 0')
    expect(formatRupiah(11966.4)).toBe('Rp 11.966')
  })
  it('modeLabel mengenali moda dan tahan moda baru', () => {
    expect(modeLabel('krl')).toBe('KRL')
    expect(modeLabel('transjakarta')).toBe('TransJakarta')
    expect(modeLabel('monorel')).toBe('MONOREL')
  })
  it('nowHHMM selalu dua digit', () => {
    expect(nowHHMM(new Date(2026, 0, 1, 1, 5))).toBe('01:05')
  })
  it('isValidHHMM menolak jam di luar rentang', () => {
    expect(isValidHHMM('23:59')).toBe(true)
    expect(isValidHHMM('24:00')).toBe(false)
    expect(isValidHHMM('7:30')).toBe(false)
    expect(isValidHHMM('')).toBe(false)
  })
  it('arrivalDayOffset menandai tiba melewati tengah malam', () => {
    expect(arrivalDayOffset('07:30', 40)).toBe(0)
    expect(arrivalDayOffset('23:50', 30)).toBe(1)
    expect(arrivalDayOffset('23:59', 1)).toBe(1)
    expect(arrivalDayOffset('00:00', 1439)).toBe(0)
  })
})
