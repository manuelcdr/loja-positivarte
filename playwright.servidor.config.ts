import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** A loja com servidor, no motor da Cloudflare, com um banco de mentira na memória. */
export default defineConfig({
  ...base,
  testDir: 'testes/tela-servidor',
  // localhost, e não 127.0.0.1: é onde o navegador aceita o cookie seguro sem https
  use: { ...base.use, baseURL: 'http://localhost:4174' },
  webServer: {
    command: 'node ferramentas/servidor/local.mjs',
    url: 'http://localhost:4174',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
