import { useEffect, useState } from 'react'

import { fetchHealth } from '../api/health'
import type { Health } from '../api/types'

export type HealthState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; health: Health }

/** Cek /api/health sekali saat aplikasi dibuka. */
export function useHealth(): HealthState {
  const [state, setState] = useState<HealthState>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    fetchHealth(controller.signal)
      .then((health) => setState({ status: 'ready', health }))
      .catch(() => {
        // Abort saat unmount bukan error yang perlu ditampilkan
        if (!controller.signal.aborted) setState({ status: 'error' })
      })
    return () => controller.abort()
  }, [])

  return state
}
