import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// The desktop app serves the bundle from app://mailroom/, so the base stays "/" in every mode.
// `--mode desktop` still selects .env.desktop.
export default defineConfig({
  plugins: [react()],
  build: {
    sourcemap: true,
  },
})