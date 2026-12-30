import { useCallback, useEffect, useRef, useState } from 'react'

import { searchRoutes } from '../api/client'
import { ApiError, type AnyErrorCode } from '../api/errors'
import type { Route, RouteRequest } from '../api/types'

export type RouteSearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; routes: Route[] }
  | { status: 'error'; code: AnyErrorCode }

/** Pencarian rute dengan pembatalan: pencarian baru membatalkan yang masih berjalan. */
export function useRouteSearch() {
  const [state, setState] = useState<RouteSearchState>({ status: 'idle' })
  const controllerRef = useRef<AbortController | null>(null)
  const lastRequestRef = useRef<RouteRequest | null>(null)

  const search = useCallback(async (request: RouteRequest) => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    lastRequestRef.current = request
    setState({ status: 'loading' })
    try {
      const { routes } = await searchRoutes(request, controller.signal)
      if (!controller.signal.aborted) setState({ status: 'success', routes })
    } catch (err) {
      if (controller.signal.aborted) return
      setState({ status: 'error', code: err instanceof ApiError ? err.code : 'INTERNAL' })
    }
  }, [])

  const retry = useCallback(() => {
    if (lastRequestRef.current) void search(lastRequestRef.current)
  }, [search])

  /** Kembali ke keadaan awal dan batalkan pencarian yang masih berjalan. */
  const reset = useCallback(() => {
    controllerRef.current?.abort()
    lastRequestRef.current = null
    setState({ status: 'idle' })
  }, [])

  useEffect(() => () => controllerRef.current?.abort(), [])

  return { state, search, retry, reset }
}
