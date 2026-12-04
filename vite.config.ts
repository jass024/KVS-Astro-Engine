import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// Builds one self-contained HTML file (library inlined, no network calls).
export default defineConfig({
  root: "src",
  plugins: [viteSingleFile()],
  build: { outDir: "../dist", emptyOutDir: true },
});
