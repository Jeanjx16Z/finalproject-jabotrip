import { rmSync } from 'node:fs'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vitest/config'

// Alamat backend saat pengembangan lokal. Di produksi, Nginx yang mem-proxy /api dan /ws.
const backend = process.env.BACKEND_URL ?? 'http://localhost:8000'

/** Service worker MSW hanya dipakai saat pengembangan; jangan ikut dikirim ke produksi. */
const dropMockWorker = (): Plugin => ({
  name: 'drop-mock-worker',
  apply: 'build',
  closeBundle() {
    rmSync('dist/mockServiceWorker.js', { force: true })
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), dropMockWorker()],
  server: {
    // Diagram jalur membaca ../data, dan contract test membaca ../docs
    fs: { allow: ['..'] },
    proxy: {
      '/api': { target: backend, changeOrigin: true },
      '/ws': { target: backend.replace(/^http/, 'ws'), ws: true },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
