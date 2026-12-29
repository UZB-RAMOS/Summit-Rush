import { defineConfig, devices } from '@playwright/test'

const chrome = { channel: 'chrome', launchOptions: { args: ['--enable-gpu', '--ignore-gpu-blocklist'] } }

/** Sinovlar kirish oynasidan o'tib, o'zbekcha ochiladi. Akkaunt sinovlari (account.spec.ts) buni bo'sh holat bilan almashtiradi. */
const player = [{ name: 'sr:guest', value: '1' }, { name: 'sr:lang', value: 'uz' }]
const storageState = { cookies: [], origins: ['http://localhost:5190', 'http://localhost:4321', 'http://localhost:4330', 'https://localhost'].map((origin) => ({ origin, localStorage: player })) }

export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  fullyParallel: true,
  workers: 4,
  reporter: 'list',
  use: { baseURL: 'http://localhost:5190', viewport: { width: 1280, height: 720 }, storageState },
  webServer: [
    { command: 'npm run dev', url: 'http://localhost:5190', reuseExistingServer: true },
    { command: 'npm run site:build && npm run site', url: 'http://localhost:4321/en/', reuseExistingServer: true, timeout: 120_000 },
    // Onlayn sinovlar uchun alohida server: yo'l qisqa, reytingi o'zida.
    { command: 'npm run server:build && node apps/server/dist/main.js', url: 'http://localhost:4330/health', reuseExistingServer: false, env: { PORT: '4330', RACE_M: '600', PLACE: 'Sinov shahri', DATA_DIR: 'node_modules/.cache/online-test', OWNER_LOGIN: 'SinovEgasi', GOOGLE_CLIENT_ID: 'sinov-ilova', GOOGLE_CERTS: 'http://localhost:4331/certs' } },
  ],
  projects: [
    { name: 'chrome', use: chrome, testIgnore: /phone|site|online|account|google|premium|app\.spec/ },
    { name: 'phone', use: { ...devices['Pixel 7 landscape'], ...chrome }, testMatch: /phone/ },
    { name: 'app', use: { ...devices['Pixel 7 landscape'], ...chrome }, testMatch: /app\.spec/ },
    { name: 'site', use: { ...chrome, baseURL: 'http://localhost:4321' }, testMatch: /site/ },
    { name: 'online', use: { ...chrome, baseURL: 'http://localhost:4330' }, testMatch: /online|account|google|premium/, timeout: 90_000 },
    { name: 'firefox', use: { browserName: 'firefox' }, testMatch: /determinism/ },
    { name: 'webkit', use: { browserName: 'webkit' }, testMatch: /determinism/ },
  ],
})
