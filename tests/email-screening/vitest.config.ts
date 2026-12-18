// tests/email-screening/vitest.config.ts

import { defineConfig } from 'vitest/config'
import path from 'path'

// Isolated from the root config, whose setup file exits without a live
// DATABASE_URL. No real DNS or network: every lookup is mocked. The Postgres
// suite needs CONTACT_TEST_DATABASE_URL (the same scratch database as the
// contact tests) and is skipped without it.
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/email-screening/**/*.test.ts'],
    unstubEnvs: true,
    testTimeout: 30000,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '../../'),
    },
  },
})
