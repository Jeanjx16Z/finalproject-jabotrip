/** Tipe yang mengikuti docs/API_CONTRACT.md. Tipe rute dan chat ditambahkan pada M1. */

/** Respons GET /api/health */
export interface Health {
  status: 'ok'
  llm_configured: boolean
  exa_configured: boolean
  index_ready: boolean
}
