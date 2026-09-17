import { defineConfig, devices } from '@playwright/test';

// Isolated UI regressions: this command never connects to the real database.
export default defineConfig({
  testDir: './tests/playwright',
  testMatch: 'menu-minimum.spec.ts',
  workers: 1,
  use: { ...devices['Desktop Chrome'], channel: process.env.PLAYWRIGHT_CHANNEL, baseURL: 'http://127.0.0.1:4400', screenshot: 'only-on-failure' },
  webServer: [
    { command: 'npx tsx tests/fixtures/menu-server.ts', url: 'http://127.0.0.1:4401', reuseExistingServer: false },
    {
      command: 'npm run dev -- --port 4400', url: 'http://127.0.0.1:4400/menu', reuseExistingServer: false, timeout: 120000,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:4401', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'fixture-anon-key',
        SUPABASE_SERVICE_ROLE_KEY: 'fixture-service-key', RESEND_API_KEY: '', NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:4400',
        ADMIN_PASSCODE: 'menu-fixture-passcode',
      },
    },
  ],
});
