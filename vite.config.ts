import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/screenshots/**', '**/.tmp/**', '**/tests/**'],
    },
    watch: { ignored: ['**/screenshots/**', '**/tests/results/**'] },
  },
  build: {
    outDir: 'dist/client',
  },
});
