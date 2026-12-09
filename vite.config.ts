import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  // Browser storage (IndexedDB/OPFS) belongs to the origin, port included.
  // Fixed ports with strictPort fail loudly instead of silently moving to
  // another port, where saved projects and media would seem to be gone.
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
});
