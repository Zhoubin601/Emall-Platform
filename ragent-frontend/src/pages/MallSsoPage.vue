<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '@/services/api'
import { storage } from '@/utils/storage'
import type { User } from '@/types'

const route = useRoute()
const error = ref('')
const verifierKey = 'ragent-sso-verifier'

function getMallOrigin(): string {
  const configuredOrigin = import.meta.env.VITE_MALL_ORIGIN?.trim()
  if (configuredOrigin) return configuredOrigin

  const origin = new URL(window.location.origin)
  origin.port = '5173'
  return origin.origin
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

onMounted(async () => {
  try {
    if (route.path === '/sso/start') {
      const verifier = toHex(crypto.getRandomValues(new Uint8Array(32)))
      sessionStorage.setItem(verifierKey, verifier)

      const digest = await crypto.subtle.digest(
          'SHA-256', new TextEncoder().encode(verifier)
      )
      const url = new URL('/ragent-sso', getMallOrigin())
      url.searchParams.set('challenge', toHex(new Uint8Array(digest)))
      window.location.replace(url.toString())
      return
    }

    const code = new URLSearchParams(window.location.hash.slice(1)).get('code')
    const verifier = sessionStorage.getItem(verifierKey)
    sessionStorage.removeItem(verifierKey)
    window.history.replaceState(window.history.state, '', window.location.pathname)

    if (!code || !verifier) {
      throw new Error('请在同一个标签页从商城重新进入客服')
    }

    const user = await api.post<User, User>('/auth/mall/exchange', { code, verifier })
    storage.setToken(user.token)
    storage.setUser(user)
    window.location.replace('/chat')
  } catch (exception) {
    error.value = exception instanceof Error ? exception.message : '客服登录失败'
  }
})
</script>

<template>
  <p>{{ error || '正在进入 AI 客服…' }}</p>
</template>
