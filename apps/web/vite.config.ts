import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// https://vite.dev/config/
// The desktop app serves the bundle from app://mailroom/, so the base stays "/" in every mode.
// `--mode desktop` still selects .env.desktop.
// "@" points at src so Arc components (src/components/arc) import the way their docs show.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  build: {
    sourcemap: true,
  },
});
