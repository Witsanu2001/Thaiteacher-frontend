import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { randomUUID } from 'node:crypto'
import { fileURLToPath, URL } from 'node:url'

const buildId = process.env.DEPLOYMENT_ID || `local-${Date.now()}-${randomUUID().slice(0,8)}`
if (!/^[A-Za-z0-9_-]{1,100}$/.test(buildId)) throw new Error('Invalid deployment identifier')

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  define: { __APP_BUILD_ID__: JSON.stringify(buildId) },
  plugins: [react(), tailwindcss(), {
    name: 'deployment-version',
    generateBundle() {
      this.emitFile({type:'asset',fileName:'version.json',source:JSON.stringify({buildId,builtAt:new Date().toISOString(),commit:process.env.GITHUB_SHA || null})})
    },
  }],
})
