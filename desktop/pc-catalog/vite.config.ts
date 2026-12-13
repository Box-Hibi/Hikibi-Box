import { defineConfig } from "vite";
import { musicApi } from './server/music-api';
import react from "@vitejs/plugin-react";


export default defineConfig({
  plugins: [react(), { name: 'hikibibox-lyrics', configureServer(server) { server.middlewares.use(musicApi); }, configurePreviewServer(server) { server.middlewares.use(musicApi); } }],
  clearScreen: false,
  server: {
    host: "127.0.0.1",
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
