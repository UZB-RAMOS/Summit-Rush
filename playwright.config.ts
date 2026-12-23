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
  ],
  projects: [
    { name: 'chrome', use: chrome, testIgnore: /phone|site/ },
    { name: 'phone', use: { ...devices['Pixel 7 landscape'], ...chrome }, testMatch: /phone/ },
    { name: 'site', use: { ...chrome, baseURL: 'http://localhost:4321' }, testMatch: /site/ },
    { name: 'firefox', use: { browserName: 'firefox' }, testMatch: /determinism/ },
    { name: 'webkit', use: { browserName: 'webkit' }, testMatch: /determinism/ },
  ],
})
