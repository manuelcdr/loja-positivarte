import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'testes/tela',
  timeout: 60_000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
    launchOptions: { executablePath: process.env.CHROME },
  },
  webServer: { command: 'npm run preview', url: 'http://127.0.0.1:4173', reuseExistingServer: true },
});
