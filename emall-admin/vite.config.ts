import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'

// https://vite.dev/config/
export default defineConfig({
  // 预构建按需引入的样式，避免首次打开懒加载管理页时 Vite 重新优化并刷新页面。
  optimizeDeps: {
    include: [
      'element-plus/es',
      ...[
        'avatar', 'base', 'button', 'card', 'checkbox', 'col', 'collapse-transition',
        'config-provider', 'date-picker', 'descriptions', 'descriptions-item', 'dialog',
        'drawer', 'dropdown', 'dropdown-item', 'dropdown-menu', 'form', 'form-item',
        'icon', 'image', 'input', 'input-number', 'loading', 'option', 'pagination',
        'radio', 'radio-button', 'radio-group', 'rate', 'row', 'select', 'switch',
        'tab-pane', 'table', 'table-column', 'tabs', 'tag', 'upload',
      ].map(name => `element-plus/es/components/${name}/style/css`),
    ],
  },
  plugins: [
    vue(),
    Components({
      resolvers: [ElementPlusResolver({ directives: true })],
      dts: false
    })
  ],
  resolve: {
    alias: {
      // 保持路径别名同步
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              // ECharts 与 zrender 需要一起初始化，按大小拆包会打乱模块执行顺序。
              name: 'echarts',
              test: /node_modules[\\/](echarts|zrender)[\\/]/
            }
          ]
        }
      }
    }
  },
  server: {
    port: 5174, // 保持你当前的端口
    proxy: {
      // ✨ 关键同步 1：将 /api 开头的请求转给后端
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true
      },
      // ✨ 关键同步 2：将图片资源请求转给后端，解决图片加载失败问题
      '/uploads': {
        target: 'http://localhost:8080',
        changeOrigin: true
      }
    }
  }
})
