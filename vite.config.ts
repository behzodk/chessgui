import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Cross-origin isolation headers enable SharedArrayBuffer, which the
// multi-threaded Stockfish WASM build requires. The app falls back to the
// single-threaded build at runtime if `crossOriginIsolated` is false.
const coiHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { headers: coiHeaders },
  preview: { headers: coiHeaders },
})
