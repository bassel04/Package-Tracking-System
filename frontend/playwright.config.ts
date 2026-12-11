import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './e2e', timeout: 60000, workers: 1,
  use: { baseURL: process.env.E2E_BASE_URL || 'http://localhost:8080', headless: true,
    screenshot: 'only-on-failure', trace: 'off' },
  reporter: 'list',
})
