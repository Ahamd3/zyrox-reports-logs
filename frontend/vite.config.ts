import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// host: true listens on every interface, so the page answers on 127.0.0.1
// (laptop, unchanged) and on the machine's LAN address (phone, same Wi-Fi).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true },
  preview: { port: 4173, host: true },
})
