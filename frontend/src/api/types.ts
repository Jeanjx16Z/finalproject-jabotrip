/** Tipe yang mengikuti docs/API_CONTRACT.md (v1). Ubah kontrak lebih dulu, baru berkas ini. */

// ───────── REST ─────────

/** Respons GET /api/health */
export interface Health {
  status: 'ok'
  llm_configured: boolean
  exa_configured: boolean
  index_ready: boolean
}

/** Elemen respons GET /api/stations?q= */
export interface Station {
  id: string
  name: string
  /** Moda stasiun, mis. "krl", "mrt", "lrt". Kontrak hanya menyebut string, jadi UI harus tahan nilai baru. */
  mode: string
  lines: string[]
}

/** Moda yang dapat dipilih pada form (tab). TransJakarta tidak termasuk; ditangani chatbot. */
export type RouteMode = 'all' | 'krl' | 'mrt_lrt'

/** Body POST /api/routes */
export interface RouteRequest {
  origin_id: string
  destination_id: string
  /** Format "HH:MM", 24 jam */
  depart_at: string
  mode: RouteMode
}

export const ROUTE_LABELS = ['tercepat', 'termurah', 'transit_minimum'] as const
export type RouteLabel = (typeof ROUTE_LABELS)[number]

export interface RouteStep {
  from: string
  to: string
  mode: string
  line: string
  duration_min: number
}

export interface Route {
  labels: RouteLabel[]
  modes: string[]
  depart_at: string
  arrive_at: string
  duration_min: number
  transfers: number
  fare_idr: number
  /** Kontrak: selalu true pada v1. UI tetap melabeli tarif sebagai estimasi. */
  is_estimate: boolean
  steps: RouteStep[]
}

export interface RoutesResponse {
  routes: Route[]
}

/** Kode error REST menurut kontrak. */
export const API_ERROR_CODES = [
  'STATION_NOT_FOUND',
  'NO_ROUTE',
  'MODE_NOT_SUPPORTED',
  'INPUT_INVALID',
  'RATE_LIMITED',
  'INTERNAL',
] as const
export type ApiErrorCode = (typeof API_ERROR_CODES)[number]

/** Kode yang dibuat klien sendiri ketika respons server tidak tersedia atau tidak valid. */
export type ClientErrorCode = 'NETWORK' | 'TIMEOUT' | 'INVALID_RESPONSE'

// ───────── WebSocket /ws/chat ─────────

/** Batas panjang pesan menurut kontrak. */
export const CHAT_MAX_LENGTH = 1000

export interface ChatClientMessage {
  type: 'message'
  session_id: string
  content: string
}

export const CHAT_STAGES = ['thinking', 'searching', 'routing'] as const
export type ChatStage = (typeof CHAT_STAGES)[number]

export const SOURCE_ORIGINS = ['dokumen', 'web', 'graph'] as const
export type SourceOrigin = (typeof SOURCE_ORIGINS)[number]

/** Sumber jawaban. Seluruh isinya TIDAK tepercaya (bisa berasal dari web). */
export interface ChatSource {
  title: string
  url: string
  snippet: string
  origin: SourceOrigin
}

export const CHAT_ERROR_CODES = ['LLM_NOT_CONFIGURED', 'RATE_LIMITED', 'INPUT_INVALID', 'INTERNAL'] as const
export type ChatErrorCode = (typeof CHAT_ERROR_CODES)[number]

export type ChatServerMessage =
  | { type: 'status'; stage: ChatStage }
  | { type: 'token'; content: string }
  | { type: 'sources'; sources: ChatSource[] }
  | { type: 'done' }
  | { type: 'error'; code: ChatErrorCode; message: string }
