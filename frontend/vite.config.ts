/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // Com o pool padrão, duas execuções ao mesmo tempo (ex.: npm test e a extensão do
    // editor) falham no Windows com "Cannot read properties of undefined (reading 'config')".
    // vmThreads não tem esse problema e cria o jsdom uma vez por worker (mais rápido).
    pool: 'vmThreads',
    globals: true,
    setupFiles: ['./src/setupTests.ts'],
  },
});
