import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    vue(),
    {
      name: 'preserve-named-vue-component-styles',
      apply: 'build',
      enforce: 'post',
      transform: {
        order: 'post',
        handler(code, id) {
          const viteMeta = this.getModuleInfo(id)?.meta.vite
          if (viteMeta?.cssScopeTo) {
            // A file's scoped rules also style its named component exports.
            return {
              meta: { vite: { ...viteMeta, cssScopeTo: [viteMeta.cssScopeTo[0], undefined] } }
            }
          }
          if (!id.endsWith('.vue') || !/["']__scopeId["']/.test(code) || !/\bexport\s+(?!default\b)/.test(code)) return

          // The default and a named export can share a component. Preserve
          // attaching its scope ID when the named export is the only one used.
          return {
            code: code.replace(/(export default\s+)\/\*#__PURE__\*\/\s*(?=_export_sfc\()/, '$1')
          }
        }
      }
    }
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    host: '127.0.0.1',
    port: 5175,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:9090',
        changeOrigin: true
      }
    }
  }
})
