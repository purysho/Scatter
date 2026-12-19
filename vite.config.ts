import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({ mode }) => ({
  base: mode === 'desktop' ? './' : '/Scatter/',
  plugins: [mode === 'desktop' ? undefined : react()].filter(Boolean),
  build: { outDir: 'dist', sourcemap: false }
}));
