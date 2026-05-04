import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: { cssMinify: 'esbuild' },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_DEV_PROXY_TARGET || 'http://localhost:3000',
        changeOrigin: true
      },
      '/files': {
        // In docker/prod /files is handled by nginx -> minio.
        // In local dev without nginx we proxy directly to MinIO bucket.
        target: process.env.VITE_DEV_MINIO_TARGET || 'http://localhost:9100',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/files/, '/messenger')
      },
      '/ws': {
        target: process.env.VITE_DEV_PROXY_TARGET || 'http://localhost:3000',
        ws: true,
        changeOrigin: true
      }
    }
  },
  preview: { port: 4173 }
});

