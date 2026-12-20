import { defineConfig } from "vite";
import { mollyPlugin } from "./scripts/molly-api.mjs";
import { researchPlugin } from "./scripts/research-api.mjs";
export default defineConfig({
  plugins: [researchPlugin(), mollyPlugin()],
  worker: { format: "es" },
  base: "./",
  build: {
    rollupOptions: {
      output: {
        assetFileNames: (asset) =>
          asset.names?.includes("spa.traineddata.gz")
            ? "assets/[name][extname]"
            : "assets/[name]-[hash][extname]",
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    watch: { ignored: ["**/release/**", "**/artifacts/**"] },
  },
  preview: { port: 4173, strictPort: true },
});
