import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import {transform as transformCss} from 'lightningcss'
import { randomUUID } from 'node:crypto'
import { fileURLToPath, URL } from 'node:url'

const buildId = process.env.DEPLOYMENT_ID || `local-${Date.now()}-${randomUUID().slice(0,8)}`
if (!/^[A-Za-z0-9_-]{1,100}$/.test(buildId)) throw new Error('Invalid deployment identifier')

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = env.API_PROXY_TARGET || env.VITE_API_URL || "http://localhost:8080";
  return {
  server: {
    host: '0.0.0.0',
    port: 5714,
    strictPort: true,
    headers: { "Cross-Origin-Opener-Policy": "same-origin-allow-popups" },
    proxy: { "/api": { target: apiTarget, changeOrigin: true } },
  },

  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  css: { transformer: 'lightningcss', lightningcss: { targets: { safari: (15 << 16) | (4 << 8), ios_saf: (15 << 16) | (4 << 8) } } },
  build: { target: ['es2020', 'safari15.4'], cssTarget: 'safari15.4' },
  optimizeDeps: { exclude: ['@docx-editor.dev/core', '@docx-editor.dev/react'] },
  define: { __APP_BUILD_ID__: JSON.stringify(buildId), ...(command === "serve" ? { "import.meta.env.VITE_API_URL": JSON.stringify("") } : {}) },
  plugins: [react(), tailwindcss(), {
    name: 'docx-safari-compatible-number-slashes',
    enforce: 'pre',
    transform(code, id) {
      if (!id.replaceAll('\\', '/').includes('/@docx-editor.dev/core/')) return;
      // Keep numeric slash replacement identical without Safari 16.4 lookbehind.
      const pattern = '/(?<=[0-9])\\/(?=[0-9])/gu';
      if (!code.includes(pattern)) return;
      return code.replaceAll(pattern, '({[Symbol.replace]:(text,replacement)=>text.replace(/([0-9])\\/(?=[0-9])/gu,(_match,digit)=>digit+replacement)})');
    },
  }, {
    name: 'safari-legacy-palette',
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type !== 'asset' || !file.fileName.endsWith('.css') || typeof file.source !== 'string') continue;
        file.source = file.source.replace(/oklch\([^()]*\)/g, color => {
          const css = transformCss({ filename: 'palette.css', code: Buffer.from(`a{color:${color}}`), targets: { safari: (15 << 16) | (4 << 8) }, minify: true }).code.toString();
          return /color:([^;}]+)/.exec(css)?.[1] || color;
        });
      }
    },
  }, {
    name: 'deployment-version',
    generateBundle() {
      this.emitFile({type:'asset',fileName:'version.json',source:JSON.stringify({buildId,builtAt:new Date().toISOString(),commit:process.env.GITHUB_SHA || null})})
    },
  }],
}
})
