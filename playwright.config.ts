import { defineConfig, devices } from '@playwright/test'

// Runs against the production build in demo mode, using the installed Chrome.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // GitHub's runner has four cores. The default of two workers no longer fits CI's 10 minutes.
  workers: process.env.CI ? 3 : undefined,
  reporter: process.env.CI ? 'github' : 'list',
  // Recording every test takes about a third of the time, so CI only records the retry.
  use: { baseURL: 'http://localhost:4173', channel: 'chrome', trace: process.env.CI ? 'on-first-retry' : 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 860 } }, testIgnore: /phone/ },
    { name: 'phone', use: { ...devices['Pixel 7'] }, testMatch: /phone/ },
  ],
  webServer: {
    command: 'npm run build -- --mode e2e && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    // Blank values win over a local .env, so tests never touch a real database.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
    reuseExistingServer: false,
  },
})
