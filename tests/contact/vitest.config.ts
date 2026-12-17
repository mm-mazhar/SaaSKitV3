// tests/contact/vitest.config.ts

import { defineConfig } from 'vitest/config'
import path from 'path'

// Isolated from the root config, whose setup file exits without a live
// DATABASE_URL. The rate-limit suite needs CONTACT_TEST_DATABASE_URL and is
// skipped without it; everything else here runs with no services.
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/contact/**/*.test.ts'],
    unstubEnvs: true,
    testTimeout: 30000,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '../../'),
    },
  },
})
