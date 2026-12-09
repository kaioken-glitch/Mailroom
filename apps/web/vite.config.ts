import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // "./" makes asset paths relative so the bundle works from file:// in the desktop app
  base: mode === 'desktop' ? './' : '/',
  build: {
    sourcemap: true,
  },
}))