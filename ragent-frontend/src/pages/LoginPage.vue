<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Eye, EyeOff, Lock, User } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { useAuthStore } from '@/stores/authStore'

const router = useRouter()
const auth = useAuthStore()
const showPassword = ref(false)
const remember = ref(true)
const form = reactive({ username: 'admin', password: 'admin' })
const error = ref<string | null>(null)

function inputValue(event: Event) {
  return (event.target as HTMLInputElement).value
}

async function handleSubmit() {
  error.value = null
  if (!form.username.trim() || !form.password.trim()) {
    error.value = '请输入用户名和密码。'
    return
  }
  try {
    await auth.login(form.username.trim(), form.password.trim())
    await router.push('/chat')
  } catch (failure) {
    error.value = (failure as Error).message || '登录失败，请稍后重试。'
  }
}
</script>

<template>
  <div class="relative flex min-h-screen items-center justify-center px-4">
    <div
      class="absolute inset-0 bg-gradient-to-br from-slate-50 via-blue-50/50 to-blue-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900"
    />
    <div
      class="relative z-10 w-full max-w-md rounded-3xl border border-border/70 bg-background/80 p-8 shadow-soft backdrop-blur"
    >
      <div class="mb-6">
        <p class="font-display text-2xl font-semibold">欢迎回来</p>
        <p class="mt-1 text-sm text-muted-foreground">登录后继续你的检索增强对话。</p>
      </div>
      <form class="space-y-4" @submit.prevent="handleSubmit">
        <div class="space-y-2">
          <label class="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >用户名</label
          >
          <div class="relative">
            <User class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="请输入用户名"
              :value="form.username"
              class-name="pl-10"
              autocomplete="username"
              @input="form.username = inputValue($event)"
            />
          </div>
        </div>
        <div class="space-y-2">
          <label class="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >密码</label
          >
          <div class="relative">
            <Lock class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              :type="showPassword ? 'text' : 'password'"
              placeholder="请输入密码"
              :value="form.password"
              class-name="pl-10 pr-10"
              autocomplete="current-password"
              @input="form.password = inputValue($event)"
            />
            <button
              type="button"
              class="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              aria-label="显示或隐藏密码"
              @click="showPassword = !showPassword"
            >
              <EyeOff v-if="showPassword" class="h-4 w-4" />
              <Eye v-else class="h-4 w-4" />
            </button>
          </div>
        </div>
        <div class="flex items-center justify-between text-sm">
          <label class="flex items-center gap-2 text-muted-foreground">
            <Checkbox :model-value="remember" @update:model-value="remember = Boolean($event)" />
            记住我
          </label>
          <span class="text-xs text-muted-foreground">账号由管理员初始化</span>
        </div>
        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
        <Button type="submit" class-name="w-full" :disabled="auth.isLoading">
          {{ auth.isLoading ? '正在登录...' : '登录' }}
        </Button>
      </form>
    </div>
  </div>
</template>
