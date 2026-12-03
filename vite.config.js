import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1', proxy: { '/api': 'http://127.0.0.1:3000' } },
  build: { rollupOptions: { output: { manualChunks(id) {
    if(id.includes('@react-pdf') || id.includes('yoga-layout') || id.includes('fontkit'))return 'pdf-vendor';
    if(id.includes('exceljs'))return 'excel-vendor';
  } } } },
})
