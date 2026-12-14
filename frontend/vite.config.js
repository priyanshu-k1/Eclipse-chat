import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // vodozemac ships a .wasm that its loader finds with `new URL(..., import.meta.url)`.
  // Keep it out of dependency pre-bundling so that path still resolves, and build the
  // crypto worker as an ES module so it can import the package.
  optimizeDeps: { exclude: ['@dtelecom/vodozemac-wasm'] },
  worker: { format: 'es' },
})
