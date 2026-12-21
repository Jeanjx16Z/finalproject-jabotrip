import { useState } from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'jabotrip-theme'

/**
 * Tema terang/gelap. Kelas "dark" pada <html> sudah diterapkan lebih dulu oleh
 * public/theme-init.js, jadi state awal cukup dibaca dari DOM.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  )

  function toggle() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.classList.toggle('dark', next === 'dark')
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Penyimpanan diblokir: tema tetap berubah untuk sesi ini saja
    }
    setTheme(next)
  }

  return { theme, toggle }
}
