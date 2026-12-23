import { defineConfig, devices } from '@playwright/test'

const chrome = { channel: 'chrome', launchOptions: { args: ['--enable-gpu', '--ignore-gpu-blocklist'] } }

export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  fullyParallel: true,
  workers: 4,
  reporter: 'list',
  use: { baseURL: 'http://localhost:5190', viewport: { width: 1280, height: 720 } },
  webServer: [
    { command: 'npm run dev', url: 'http://localhost:5190', reuseExistingServer: true },
    { command: 'npm run site:build && npm run site', url: 'http://localhost:4321/en/', reuseExistingServer: true, timeout: 120_000 },
    // Onlayn sinovlar uchun alohida server: yo'l qisqa, reytingi o'zida.
    { command: 'npm run server:build && node apps/server/dist/main.js', url: 'http://localhost:4330/health', reuseExistingServer: false, env: { PORT: '4330', RACE_M: '600', PLACE: 'Sinov shahri', DATA_DIR: 'node_modules/.cache/online-test' } },
  ],
  projects: [
    { name: 'chrome', use: chrome, testIgnore: /phone|site|online|app\.spec/ },
    { name: 'phone', use: { ...devices['Pixel 7 landscape'], ...chrome }, testMatch: /phone/ },
    { name: 'app', use: { ...devices['Pixel 7 landscape'], ...chrome }, testMatch: /app\.spec/ },
    { name: 'site', use: { ...chrome, baseURL: 'http://localhost:4321' }, testMatch: /site/ },
    { name: 'online', use: { ...chrome, baseURL: 'http://localhost:4330' }, testMatch: /online/, timeout: 90_000 },
    { name: 'firefox', use: { browserName: 'firefox' }, testMatch: /determinism/ },
    { name: 'webkit', use: { browserName: 'webkit' }, testMatch: /determinism/ },
  ],
})
