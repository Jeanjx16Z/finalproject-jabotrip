/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true" = pakai server tiruan (MSW) di browser. Lihat .env.development */
  readonly VITE_USE_MOCK?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
