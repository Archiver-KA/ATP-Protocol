import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      ...(process.env.ATP_INTEGRATION === '1' ? [] : ['test/integration/**']),
    ],
    fileParallelism: false,
    testTimeout: 90000,
    hookTimeout: 120000,
  },
});
