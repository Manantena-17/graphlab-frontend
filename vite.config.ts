import react from '@vitejs/plugin-react'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), vue()],
  server: {
    proxy: { '/api': 'http://localhost:8080' },
  },
})
