import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: { target: "safari16", chunkSizeWarningLimit: 900 },
  server: { host: true, port: 5190, // The host stays as the browser sent it: the server refuses writes from anywhere else.
    proxy: { "/api": { target: `http://127.0.0.1:${process.env.API_PORT ?? 8290}`, changeOrigin: false } } },
});
