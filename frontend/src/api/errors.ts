import type { ApiErrorCode, ChatErrorCode, ClientErrorCode } from './types'

export type AnyErrorCode = ApiErrorCode | ChatErrorCode | ClientErrorCode

/** Error dari API. `message` dari server TIDAK ditampilkan langsung; gunakan userMessage(code). */
export class ApiError extends Error {
  readonly code: AnyErrorCode
  readonly status?: number

  constructor(code: AnyErrorCode, message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

/** Teks untuk pengguna per kode: menjelaskan apa yang terjadi dan apa yang bisa dilakukan. */
const MESSAGES: Record<AnyErrorCode, string> = {
  STATION_NOT_FOUND: 'Stasiun tidak ditemukan. Pilih salah satu dari daftar saran.',
  NO_ROUTE: 'Tidak ada rute untuk pilihan ini. Coba ganti jam berangkat atau pilih moda lain.',
  MODE_NOT_SUPPORTED: 'Moda ini belum didukung pencarian rute. Tanyakan ke chatbot.',
  INPUT_INVALID: 'Data yang dimasukkan belum valid. Periksa stasiun asal, tujuan, dan jam berangkat.',
  RATE_LIMITED: 'Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.',
  INTERNAL: 'Terjadi masalah di server. Coba lagi beberapa saat lagi.',
  LLM_NOT_CONFIGURED: 'Chatbot belum aktif karena kunci API belum diisi pada konfigurasi server.',
  NETWORK: 'Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.',
  TIMEOUT: 'Server terlalu lama merespons. Coba lagi.',
  INVALID_RESPONSE: 'Server mengirim data yang tidak dikenali. Coba lagi nanti.',
}

export function userMessage(code: AnyErrorCode): string {
  return MESSAGES[code]
}
