<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, Bot, CircleAlert, LoaderCircle, ShoppingBag } from 'lucide-vue-next'
import { api } from '@/services/api'
import { getMallOrigin } from '@/utils/mall'
import { storage } from '@/utils/storage'
import { useAuthStore } from '@/stores/authStore'
import type { User } from '@/types'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const error = ref('')
const verifierKey = 'ragent-sso-verifier'
const mallOrigin = getMallOrigin()
const isStarting = route.name === 'MallSsoStart'

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

onMounted(async () => {
  try {
    if (isStarting) {
      const verifier = toHex(crypto.getRandomValues(new Uint8Array(32)))
      sessionStorage.setItem(verifierKey, verifier)

      const digest = await crypto.subtle.digest(
          'SHA-256', new TextEncoder().encode(verifier)
      )
      const url = new URL('/ragent-sso', mallOrigin)
      url.searchParams.set('challenge', toHex(new Uint8Array(digest)))
      window.location.replace(url.toString())
      return
    }

    const hash = route.fullPath.split('#', 2)[1]
    const code = new URLSearchParams(hash).get('code')
    const verifier = sessionStorage.getItem(verifierKey)
    sessionStorage.removeItem(verifierKey)
    await router.replace({ name: 'MallSsoCallback' })

    if (!code || !verifier) {
      throw new Error('请在同一个标签页从商城重新进入客服')
    }

    const user = await api.post<User, User>('/auth/mall/exchange', { code, verifier })
    storage.setToken(user.token)
    storage.setUser(user)
    void auth.checkAuth()
    await router.replace({ name: 'Chat' })
  } catch (exception) {
    error.value = exception instanceof Error ? exception.message : '客服登录失败'
  }
})
</script>

<template>
  <main class="sso-page">
    <section class="sso-card" aria-labelledby="sso-title">
      <div class="sso-services">
        <div class="sso-service">
          <span class="sso-service-icon sso-mall-icon"><ShoppingBag aria-hidden="true" /></span>
          <span>E-MALL</span>
        </div>
        <div class="sso-connection" aria-hidden="true"><ArrowRight /></div>
        <div class="sso-service">
          <span class="sso-service-icon sso-agent-icon"><Bot aria-hidden="true" /></span>
          <span>RAGENT</span>
        </div>
      </div>

      <div class="sso-content">
        <div v-if="error" class="sso-status" role="alert">
          <span class="sso-status-icon sso-error"><CircleAlert aria-hidden="true" /></span>
          <div class="sso-status-copy">
            <h1 id="sso-title">暂时无法进入客服</h1>
            <p>{{ error }}</p>
          </div>
        </div>
        <div v-else class="sso-status" role="status">
          <span class="sso-status-icon"><LoaderCircle class="sso-spinner" aria-hidden="true" /></span>
          <div class="sso-status-copy">
            <h1 id="sso-title">{{ isStarting ? '正在连接商城' : '正在进入 AI 客服' }}</h1>
            <p>{{ isStarting ? '接下来将验证你的商城账号。' : '登录完成后自动打开聊天。' }}</p>
          </div>
        </div>

        <div class="sso-actions">
          <a class="sso-back" :href="mallOrigin"><ArrowLeft aria-hidden="true" />返回商城</a>
          <a v-if="error" class="sso-retry" :href="router.resolve({ name: 'MallSsoStart' }).href">
            重新连接
          </a>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped>
.sso-page {
  display: grid;
  min-height: 100vh;
  min-height: 100dvh;
  place-items: center;
  padding: 24px;
  color: #172f50;
  background-color: #edf6ff;
  background-image:
    radial-gradient(ellipse at 50% 30%, #f8fbff 12%, transparent 72%),
    linear-gradient(90deg, #deedfc 1px, transparent 1px),
    linear-gradient(#deedfc 1px, transparent 1px);
  background-size: auto, 28px 28px, 28px 28px;
}

.sso-card {
  width: min(100%, 560px);
  overflow: hidden;
  border: 1px solid #b8d3f1;
  border-radius: 24px;
  background: #ffffff;
  box-shadow: 0 24px 64px -34px rgb(46 104 169 / 28%);
}

.sso-services {
  display: grid;
  grid-template-columns: auto minmax(38px, 112px) auto;
  align-items: center;
  justify-content: center;
  gap: clamp(12px, 5vw, 24px);
  padding: 30px 18px 24px;
  border-bottom: 1px solid #d8e7f8;
  background: linear-gradient(125deg, #deedff, #eff6ff);
}

.sso-service {
  display: grid;
  justify-items: center;
  gap: 8px;
  font-size: 0.75rem;
  font-weight: 750;
  letter-spacing: 0.13em;
}

.sso-service-icon {
  display: grid;
  width: 52px;
  height: 52px;
  place-items: center;
  border-radius: 16px;
}

.sso-service-icon svg {
  width: 25px;
  height: 25px;
}

.sso-mall-icon {
  border: 1px solid #b8d3f1;
  color: #1856ad;
  background: #ffffff;
}

.sso-agent-icon {
  color: #ffffff;
  background: #2874db;
}

.sso-connection {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 24px;
  color: #2874db;
}

.sso-connection::before,
.sso-connection::after {
  flex: 1;
  border-top: 1px dashed #84afe1;
  content: '';
}

.sso-connection svg {
  width: 17px;
  height: 17px;
  flex: none;
}

.sso-content {
  padding: clamp(18px, 5vw, 32px);
}

.sso-status {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}

.sso-status-icon {
  display: grid;
  width: 36px;
  height: 36px;
  flex: none;
  place-items: center;
  border-radius: 12px;
  color: #2874db;
  background: #deedff;
}

.sso-status-icon svg {
  width: 19px;
  height: 19px;
}

.sso-error {
  color: #a2253c;
  background: #fae7eb;
}

.sso-status-copy {
  min-width: 0;
  overflow-wrap: anywhere;
}

.sso-status h1 {
  margin: 0;
  font-size: clamp(1.25rem, 4vw, 1.625rem);
  font-weight: 700;
  line-height: 1.4;
  text-wrap: balance;
}

.sso-status p {
  margin: 5px 0 0;
  color: #425e7e;
  font-size: 0.9rem;
  line-height: 1.6;
}

.sso-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 16px;
  padding-top: 14px;
  margin-top: 24px;
  border-top: 1px solid #d8e7f8;
}

.sso-actions a {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: none;
}

.sso-back {
  color: #1856ad;
}

.sso-back:hover {
  background: #e6f2ff;
}

.sso-back svg {
  width: 16px;
  height: 16px;
}

.sso-retry {
  color: #fff;
  background: #2066c4;
}

.sso-retry:hover {
  background: #1856ad;
}

.sso-actions a:focus-visible {
  outline: 2px solid #2874db;
  outline-offset: 3px;
}

@media (prefers-reduced-motion: no-preference) {
  .sso-spinner {
    animation: sso-spin 0.9s linear infinite;
  }

  @keyframes sso-spin {
    to { transform: rotate(360deg); }
  }
}
</style>
