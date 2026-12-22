import { parseRoutesResponse, parseStations } from './guards'
import { request } from './request'
import type { RoutesResponse, RouteRequest, Station } from './types'

export { ApiError, userMessage } from './errors'
export { fetchHealth } from './health'

/** GET /api/stations?q= untuk autocomplete. */
export function fetchStations(query: string, signal?: AbortSignal): Promise<Station[]> {
  const q = encodeURIComponent(query.trim())
  return request(`/api/stations?q=${q}`, parseStations, { signal })
}

/** POST /api/routes */
export function searchRoutes(body: RouteRequest, signal?: AbortSignal): Promise<RoutesResponse> {
  return request('/api/routes', parseRoutesResponse, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
}
