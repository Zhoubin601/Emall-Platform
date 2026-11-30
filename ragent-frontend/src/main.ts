import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { useAuthStore } from './stores/authStore'
import { useThemeStore } from './stores/themeStore'
import './styles/globals.css'

const app = createApp(App)
app.use(createPinia())
useThemeStore().initialize()
if (!window.location.pathname.startsWith('/sso/')) {
  void useAuthStore().checkAuth()
}

let scrollIdleTimer: ReturnType<typeof setTimeout> | undefined
function handleScrollActivity() {
  document.documentElement.classList.add('is-scrolling')
  clearTimeout(scrollIdleTimer)
  scrollIdleTimer = setTimeout(() => {
    document.documentElement.classList.remove('is-scrolling')
  }, 800)
}

for (const event of ['scroll', 'wheel', 'touchmove']) {
  window.addEventListener(event, handleScrollActivity, { capture: true, passive: true })
}

app.use(router)
app.mount('#app')
