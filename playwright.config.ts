import { defineConfig } from '@playwright/test'

const port = Number(process.env.PORT || 4282)
const baseURL = 'http://127.0.0.1:' + port + '/qa-release-readiness/'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  use: { baseURL, hasTouch: true, viewport: { width: 1024, height: 768 }, actionTimeout: 4000 },
  webServer: {
    command: 'node scripts/serve.mjs',
    env: { PORT: String(port) },
    url: baseURL,
    reuseExistingServer: false,
  },
  reporter: [['list'], ['json', { outputFile: 'artifacts/browser-results.json' }]],
})
