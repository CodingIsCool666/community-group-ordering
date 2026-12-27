import { defineConfig, devices } from '@playwright/test';

// All app data and writes go to a loopback fixture, never a real database.
export default defineConfig({
  testDir: './tests/playwright',
  testMatch: ['inventory.spec.ts', 'polish.spec.ts'],
  workers: 1,
  use: {
    ...devices['Desktop Chrome'],
    channel: process.env.PLAYWRIGHT_CHANNEL,
    baseURL: 'http://127.0.0.1:4410',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: [
    { command: 'npx tsx tests/fixtures/inventory-server.ts', url: 'http://127.0.0.1:4411', reuseExistingServer: false },
    {
      command: 'npm run dev -- --hostname 127.0.0.1 --port 4410', url: 'http://127.0.0.1:4410/menu',
      reuseExistingServer: false, timeout: 120000,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:4411',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'fixture-anon-key',
        SUPABASE_SERVICE_ROLE_KEY: 'fixture-service-key',
        RESEND_API_KEY: '', RESTAURANT_NOTIFICATION_EMAIL: '',
        NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:4410',
        SITE_URL: 'http://127.0.0.1:4410',
        ADMIN_PASSCODE: 'inventory-fixture-passcode',
      },
    },
  ],
});
