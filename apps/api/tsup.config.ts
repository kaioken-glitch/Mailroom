import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/server.ts"],
  format: ["esm"],
  outDir: "dist",
  clean: true,
  // Never bundle packages from node_modules. Node loads them at runtime instead.
  skipNodeModulesBundle: true,
});