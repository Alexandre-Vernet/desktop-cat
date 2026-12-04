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
      input: { main: resolve(__dirname, "index.html"), bowl: resolve(__dirname, "bowl.html"),
        laser: resolve(__dirname, "laser.html"),
        toy: resolve(__dirname, "toy.html"),
      },
    },
  },
});
