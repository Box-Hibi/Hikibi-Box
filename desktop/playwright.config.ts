import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  testMatch: ['contrast.spec.ts', 'notifications.spec.ts', 'auth.spec.ts', 'stabilization.spec.ts', 'social.spec.ts', 'studio.spec.ts', 'upgrade.spec.ts', 'navigation-downloads.spec.ts', 'native-extras.spec.ts', 'desktop-small.spec.ts', 'radio.spec.ts', 'collections.spec.ts', 'player.spec.ts', 'catalog.spec.ts', 'profile.spec.ts', 'themes.spec.ts', 'polish.spec.ts', 'sessions.spec.ts'],
  timeout: 30000,
  workers: 1,
  use: { channel: 'msedge', headless: true, baseURL: 'http://127.0.0.1:1421', viewport: { width: 1280, height: 960 }, screenshot: 'only-on-failure' },
  webServer: { command: 'npm run dev -- --port 1421', url: 'http://127.0.0.1:1421', reuseExistingServer: false },
});
