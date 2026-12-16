import { defineConfig } from 'vitest/config';

// Unit tests are plain functions (pricing, time, templates, auth helpers), so they
// don't need the Cloudflare or PWA plugins from vite.config.ts. Keeping them out
// makes the test run start in about a second.
export default defineConfig({
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
