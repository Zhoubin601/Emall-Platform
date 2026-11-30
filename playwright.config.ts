import { defineConfig, devices } from '@playwright/test'

const clientOrigin = 'http://127.0.0.1:4173'
const ragentOrigin = 'http://127.0.0.1:4175'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: process.env.CI
    ? [['line'], ['html', { open: 'never' }]]
    : 'line',
  use: {
    serviceWorkers: 'block',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure'
  },
  projects: [
    {
      name: 'client-chromium',
      testMatch: /client\.spec\.ts$/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: clientOrigin
      }
    },
    {
      name: 'ragent-chromium',
      testMatch: /ragent\.spec\.ts$/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: ragentOrigin
      }
    },
    {
      name: 'admin-chromium',
      testMatch: /admin\.spec\.ts$/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://127.0.0.1:4174'
      }
    }
  ],
  webServer: [
    {
      command: 'npm --prefix emall-client run dev -- --host 127.0.0.1 --port 4173 --strictPort',
      url: clientOrigin,
      env: { VITE_RAGENT_ORIGIN: ragentOrigin },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000
    },
    {
      command: 'npm --prefix ragent-frontend run dev -- --port 4175 --bypass-lock',
      url: ragentOrigin,
      env: { VITE_MALL_ORIGIN: clientOrigin },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000
    },
    {
      command: 'npm --prefix emall-admin run dev -- --host 127.0.0.1 --port 4174 --strictPort',
      url: 'http://127.0.0.1:4174',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000
    }
  ]
})
