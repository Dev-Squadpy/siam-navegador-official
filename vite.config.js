import { defineConfig } from "vite";
import { mollyPlugin } from "./scripts/molly-api.mjs";
import { researchPlugin } from "./scripts/research-api.mjs";
export default defineConfig({
  plugins: [researchPlugin(), mollyPlugin()],
  base: "./",
  server: {
    port: 5173,
    strictPort: true,
    watch: { ignored: ["**/release/**", "**/artifacts/**"] },
  },
  preview: { port: 4173, strictPort: true },
});
