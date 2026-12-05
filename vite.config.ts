import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    // Ne pas surveiller la compilation Rust (fichiers verrouillés → crash du watcher).
    watch: { ignored: ["**/src-tauri/**"] },
  },
  build: {
    target: "es2022",
    outDir: "dist",
    rollupOptions: {
      input: Object.fromEntries(
        ["main", "bowl", "laser", "toy", "tree", "butterfly", "bubble"].map((p) => [p, resolve(__dirname, `${p === "main" ? "index" : p}.html`)]),
      ),
    },
  },
});
