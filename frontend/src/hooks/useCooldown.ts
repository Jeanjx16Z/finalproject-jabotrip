import { useCallback, useEffect, useState } from 'react'

/** Jeda setelah RATE_LIMITED. Kontrak API belum mengirim retry_after, jadi nilainya tetap. */
export const COOLDOWN_SECONDS = 10

/** Hitung mundur dalam detik. 0 berarti boleh mencoba lagi. */
export function useCooldown(): [number, () => void] {
  const [left, setLeft] = useState(0)

  useEffect(() => {
    if (left === 0) return
    const timer = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(timer)
  }, [left])

  const start = useCallback(() => setLeft(COOLDOWN_SECONDS), [])
  return [left, start]
}
