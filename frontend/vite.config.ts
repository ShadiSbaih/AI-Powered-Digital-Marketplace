import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The NestJS API runs on :4000; proxying keeps everything same-origin in dev.
    proxy: { "/api": process.env.API_PROXY_TARGET ?? "http://localhost:4000" },
  },
});
