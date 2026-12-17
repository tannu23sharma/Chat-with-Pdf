import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server:{
    proxy: {
      '/upload': 'http://localhost:3000',
      '/ask': 'http://localhost:3000',
      '/documents': 'http://localhost:3000',
    },
  },
  devtools: {
    apply: 'serve',
  },
});
