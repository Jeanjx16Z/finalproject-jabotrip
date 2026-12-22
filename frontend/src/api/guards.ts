/**
 * Validasi data dari server pada runtime. Data jaringan tidak boleh langsung dipercaya,
 * walaupun tipenya sudah dideklarasikan di types.ts.
 */
import { ApiError } from './errors'
import {
  API_ERROR_CODES,
  CHAT_ERROR_CODES,
  CHAT_STAGES,
  ROUTE_LABELS,
  SOURCE_ORIGINS,
  type ApiErrorCode,
  type ChatServerMessage,
  type ChatSource,
  type Route,
  type RouteLabel,
  type RoutesResponse,
  type RouteStep,
  type Station,
} from './types'

type Rec = Record<string, unknown>

const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isStrArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr)
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => isStr(v) && (list as readonly string[]).includes(v)

const invalid = (what: string) => new ApiError('INVALID_RESPONSE', `Respons ${what} tidak sesuai kontrak`)

function parseStation(v: unknown): Station | null {
  if (!isRec(v) || !isStr(v.id) || !isStr(v.name) || !isStr(v.mode) || !isStrArray(v.lines)) return null
  return { id: v.id, name: v.name, mode: v.mode, lines: v.lines }
}

/** GET /api/stations: harus berupa array stasiun valid. */
export function parseStations(data: unknown): Station[] {
  if (!Array.isArray(data)) throw invalid('stations')
  const stations = data.map(parseStation)
  if (stations.some((s) => s === null)) throw invalid('stations')
  return stations as Station[]
}

function parseStep(v: unknown): RouteStep | null {
  if (!isRec(v) || !isStr(v.from) || !isStr(v.to) || !isStr(v.mode) || !isStr(v.line) || !isNum(v.duration_min)) {
    return null
  }
  return { from: v.from, to: v.to, mode: v.mode, line: v.line, duration_min: v.duration_min }
}

function parseRoute(v: unknown): Route | null {
  if (
    !isRec(v) ||
    !Array.isArray(v.labels) ||
    !isStrArray(v.modes) ||
    !isStr(v.depart_at) ||
    !isStr(v.arrive_at) ||
    !isNum(v.duration_min) ||
    !isNum(v.transfers) ||
    !isNum(v.fare_idr) ||
    typeof v.is_estimate !== 'boolean' ||
    !Array.isArray(v.steps)
  ) {
    return null
  }
  const steps = v.steps.map(parseStep)
  if (steps.some((s) => s === null)) return null
  // Label baru dari server yang belum kita kenal dibuang, supaya satu label asing tidak merusak seluruh hasil
  const labels = v.labels.filter((l): l is RouteLabel => oneOf(ROUTE_LABELS, l))
  return {
    labels,
    modes: v.modes,
    depart_at: v.depart_at,
    arrive_at: v.arrive_at,
    duration_min: v.duration_min,
    transfers: v.transfers,
    fare_idr: v.fare_idr,
    is_estimate: v.is_estimate,
    steps: steps as RouteStep[],
  }
}

/** POST /api/routes */
export function parseRoutesResponse(data: unknown): RoutesResponse {
  if (!isRec(data) || !Array.isArray(data.routes)) throw invalid('routes')
  const routes = data.routes.map(parseRoute)
  if (routes.some((r) => r === null)) throw invalid('routes')
  return { routes: routes as Route[] }
}

/** Body error REST `{error:{code,message}}`. Kode tak dikenal dianggap INTERNAL. */
export function parseApiErrorBody(data: unknown, status: number): ApiError {
  if (isRec(data) && isRec(data.error) && isStr(data.error.message)) {
    const code: ApiErrorCode = oneOf(API_ERROR_CODES, data.error.code) ? data.error.code : 'INTERNAL'
    return new ApiError(code, data.error.message, status)
  }
  return new ApiError('INTERNAL', `HTTP ${status}`, status)
}

function parseSource(v: unknown): ChatSource | null {
  if (!isRec(v) || !isStr(v.title) || !isStr(v.url) || !isStr(v.snippet) || !oneOf(SOURCE_ORIGINS, v.origin)) {
    return null
  }
  return { title: v.title, url: v.url, snippet: v.snippet, origin: v.origin }
}

/**
 * Pesan WebSocket dari server. Mengembalikan null untuk JSON rusak atau tipe yang tidak dikenal,
 * sehingga pemanggil dapat mengabaikannya tanpa crash.
 */
export function parseServerMessage(raw: unknown): ChatServerMessage | null {
  if (!isStr(raw)) return null
  let v: unknown
  try {
    v = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRec(v)) return null

  switch (v.type) {
    case 'status':
      return oneOf(CHAT_STAGES, v.stage) ? { type: 'status', stage: v.stage } : null
    case 'token':
      return isStr(v.content) ? { type: 'token', content: v.content } : null
    case 'sources': {
      if (!Array.isArray(v.sources)) return null
      const sources = v.sources.map(parseSource)
      return sources.some((s) => s === null) ? null : { type: 'sources', sources: sources as ChatSource[] }
    }
    case 'done':
      return { type: 'done' }
    case 'error':
      return oneOf(CHAT_ERROR_CODES, v.code) && isStr(v.message)
        ? { type: 'error', code: v.code, message: v.message }
        : null
    default:
      return null
  }
}
