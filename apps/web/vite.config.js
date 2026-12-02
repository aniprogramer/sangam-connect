import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@sangam/shared": path.resolve(__dirname, "../../packages/shared/src/index.js"),
      "@sangam/api-client": path.resolve(__dirname, "../../packages/api-client/src/index.js"),
      "@sangam/tokens": path.resolve(__dirname, "../../packages/tokens/src/index.js"),
    },
  },
  // Listed so a livekit-client upgrade changes the config hash and rebuilds the prebundled copy;
  // a stale 2.23.0 bundle times out publishing against our LiveKit 1.7 server.
  optimizeDeps: {
    include: ["livekit-client", "@livekit/components-react"],
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:8002",
        changeOrigin: true,
      },
      "/socket.io": {
        target: "http://localhost:8002",
        ws: true,
      },
    },
  },
});
