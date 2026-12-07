import { defineConfig, loadEnv } from "vite";
import {authConfig} from './src/auth/authFlow';
import { musicApi } from './server/music-api';
import react from "@vitejs/plugin-react";


export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // Fail before bundling if someone accidentally supplies a privileged key.
  authConfig(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);
  return {
  plugins: [react(), { name: 'hikibibox-lyrics', configureServer(server) { server.middlewares.use(musicApi); }, configurePreviewServer(server) { server.middlewares.use(musicApi); } }],
  clearScreen: false,
  server: {
    host: "127.0.0.1",
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**", "**/tools/**", "**/release/**", "**/test-native-*/**", "**/test-results/**"] },
  },
};});
