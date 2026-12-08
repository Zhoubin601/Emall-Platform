<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, Loading, Service, ShoppingBag, Warning } from '@element-plus/icons-vue'
import { useUserStore } from '../stores/user'
import { getRagentOrigin } from '../utils/ragent'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const error = ref('')
const ticketRequest = new AbortController()

onUnmounted(() => ticketRequest.abort())

onMounted(async () => {
  const challenge = route.query.challenge
  if (typeof challenge !== 'string' || !/^[a-f0-9]{64}$/.test(challenge)) {
    error.value = '请从商城的「咨询 AI 客服」入口进入'
    return
  }

  const login = () => router.replace({
    name: 'Login',
    query: { ragentChallenge: challenge }
  })

  const token = localStorage.getItem('mall-token')
  if (!token) {
    await login()
    return
  }

  try {
    const response = await fetch('/api/ragent-sso/ticket', {
      method: 'POST',
      signal: ticketRequest.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ challenge })
    })

    if (response.status === 401) {
      userStore.logout()
      await login()
      return
    }
    if (!response.ok) {
      error.value = '商城暂时无法验证账号，请返回商城后重试。'
      return
    }

    const { code } = await response.json() as { code: string }
    if (ticketRequest.signal.aborted) return

    const url = new URL('/sso/callback', getRagentOrigin())
    url.hash = new URLSearchParams({ code }).toString()
    window.location.replace(url.toString())
  } catch {
    if (!ticketRequest.signal.aborted) {
      error.value = '商城暂时无法验证账号，请返回商城后重试。'
    }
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
          <span class="sso-service-icon sso-agent-icon"><Service aria-hidden="true" /></span>
          <span>RAGENT</span>
        </div>
      </div>

      <div class="sso-content">
        <div v-if="error" class="sso-status" role="alert">
          <span class="sso-status-icon sso-error"><Warning aria-hidden="true" /></span>
          <div class="sso-status-copy">
            <h1 id="sso-title">暂时无法进入客服</h1>
            <p>{{ error }}</p>
          </div>
        </div>
        <div v-else class="sso-status" role="status">
          <span class="sso-status-icon"><Loading class="sso-spinner" aria-hidden="true" /></span>
          <div class="sso-status-copy">
            <h1 id="sso-title">正在验证商城账号</h1>
            <p>验证完成后，会自动进入 AI 客服。</p>
          </div>
        </div>

        <div class="sso-actions">
          <RouterLink class="sso-back" to="/"><ArrowLeft aria-hidden="true" />返回商城</RouterLink>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped>
.sso-page {
  box-sizing: border-box;
  display: grid;
  min-height: 100vh;
  min-height: 100dvh;
  place-items: center;
  padding: 24px;
  background:
    radial-gradient(ellipse at 50% 24%, var(--em-primary-light) 8%, transparent 68%),
    var(--em-bg-page);
}

.sso-card {
  width: min(100%, 560px);
  overflow: hidden;
  border: 1px solid var(--em-border);
  border-radius: var(--em-radius-xl);
  background: var(--em-bg-card);
  box-shadow: 0 24px 64px -34px rgb(30 64 175 / 28%);
}

.sso-services {
  display: grid;
  grid-template-columns: auto minmax(38px, 112px) auto;
  align-items: center;
  justify-content: center;
  gap: clamp(12px, 5vw, 24px);
  padding: 30px 18px 24px;
  border-bottom: 1px solid var(--em-border);
  background: linear-gradient(125deg, #e7efff, #f4f8ff);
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
  box-sizing: border-box;
  place-items: center;
  border-radius: var(--em-radius-lg);
}

.sso-service-icon svg {
  width: 25px;
  height: 25px;
}

.sso-mall-icon {
  color: #fff;
  background: var(--em-primary);
}

.sso-agent-icon {
  border: 1px solid var(--em-primary-border);
  color: var(--em-primary);
  background: var(--em-bg-card);
}

.sso-connection {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 24px;
  color: var(--em-primary);
}

.sso-connection::before,
.sso-connection::after {
  flex: 1;
  border-top: 1px dashed #96aadb;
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
  border-radius: var(--em-radius-md);
  color: var(--em-primary);
  background: var(--em-primary-light);
}

.sso-status-icon svg {
  width: 19px;
  height: 19px;
}

.sso-error {
  color: var(--em-danger-hover);
  background: var(--em-danger-light);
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
  color: var(--em-text-secondary);
  font-size: 0.9rem;
  line-height: 1.6;
}

.sso-actions {
  display: flex;
  padding-top: 14px;
  margin-top: 24px;
  border-top: 1px solid var(--em-border);
}

.sso-back {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  gap: 7px;
  padding: 0 12px;
  border-radius: var(--em-radius-sm);
  color: var(--em-primary);
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: none;
}

.sso-back:hover {
  background: var(--em-primary-light);
}

.sso-back:focus-visible {
  outline: 2px solid var(--em-primary);
  outline-offset: 3px;
}

.sso-back svg {
  width: 16px;
  height: 16px;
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
