import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // a stamp per build: data URLs carry it, so a browser that kept an older copy fetches the new one
  define: { __BUILD__: JSON.stringify(Date.now().toString(36)) },
  build: { chunkSizeWarningLimit: 2000 },
})
