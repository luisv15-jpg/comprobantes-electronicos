import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/demos/comprobantes-electronicos/',
  plugins: [react()],
  build: {
    target: 'es2022',
    rollupOptions: {
      onwarn(warning, defaultHandler) {
        // zod trae comentarios @__PURE__ que Rollup no puede ubicar; es ruido del paquete, no del código.
        if (warning.code === 'INVALID_ANNOTATION' && warning.id?.includes('node_modules/zod')) return;
        defaultHandler(warning);
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/core/**/*.ts'],
      exclude: ['src/core/**/*.test.ts', 'src/core/__tests__/**'],
      reporter: ['text', 'html'],
    },
  },
});
