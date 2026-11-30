<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useUserStore } from '../stores/user'
import { getRagentOrigin } from '../utils/ragent'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const error = ref('')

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
      throw new Error('获取客服登录票据失败')
    }

    const { code } = await response.json() as { code: string }
    const url = new URL('/sso/callback', getRagentOrigin())
    url.hash = new URLSearchParams({ code }).toString()
    window.location.replace(url.toString())
  } catch (exception) {
    error.value = exception instanceof Error ? exception.message : '获取客服登录票据失败'
  }
})
</script>

<template>
  <p>{{ error || '正在验证商城账号…' }}</p>
</template>
