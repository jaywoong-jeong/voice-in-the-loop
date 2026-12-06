import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Static site: the landing page and a hearing archive read /data/*.json.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  server: { fs: { allow: [__dirname, path.resolve(__dirname, "../shared"), path.resolve(__dirname, "../experiments")] }, port: 5173 },
});
