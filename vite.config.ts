import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The admin panel talks only to the existing POS API (POS System/POS-System/server).
// In development Vite proxies /api to it, so session cookies stay same-origin and httpOnly.
const API_TARGET = process.env.POS_API_URL ?? 'http://127.0.0.1:3001'

export default defineConfig({
  plugins: [react()],
  server: { port: 5174, proxy: { '/api': API_TARGET } },
  preview: { port: 5174, proxy: { '/api': API_TARGET } },
})
