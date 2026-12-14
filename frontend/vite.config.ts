import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react()],
  envDir: fileURLToPath(new URL('..', import.meta.url)),
  resolve: {
    alias: {
      '@sost/shared': fileURLToPath(
        new URL('../shared/src', import.meta.url),
      ),
    },
  },
  server: {
    port: 5173,
  },
});
