<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Eye, EyeOff, Lock, User } from 'lucide-vue-next'
import Button from '@/components/ui/button.vue'
import Input from '@/components/ui/input.vue'
import Checkbox from '@/components/ui/checkbox.vue'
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
    await router.push({ name: 'Chat' })
  } catch (failure) {
    error.value = (failure as Error).message || '登录失败，请稍后重试。'
  }
}
</script>

<template>
  <div class="login-page">
    <div
      class="login-backdrop"
    />
    <div
      class="login-card"
    >
      <div class="login-card-header">
        <p class="login-title">欢迎回来</p>
        <p class="login-subtitle">登录后继续你的检索增强对话。</p>
      </div>
      <form class="login-form" @submit.prevent="handleSubmit">
        <div class="login-field">
          <label class="login-field-label"
            >用户名</label
          >
          <div class="login-input-wrap">
            <User class="login-field-icon" />
            <Input
              placeholder="请输入用户名"
              :value="form.username"
              class-name="login-username-input"
              autocomplete="username"
              @input="form.username = inputValue($event)"
            />
          </div>
        </div>
        <div class="login-field">
          <label class="login-field-label"
            >密码</label
          >
          <div class="login-input-wrap">
            <Lock class="login-field-icon" />
            <Input
              :type="showPassword ? 'text' : 'password'"
              placeholder="请输入密码"
              :value="form.password"
              class-name="login-password-input"
              autocomplete="current-password"
              @input="form.password = inputValue($event)"
            />
            <button
              type="button"
              class="login-password-toggle"
              aria-label="显示或隐藏密码"
              @click="showPassword = !showPassword"
            >
              <EyeOff v-if="showPassword" class="login-visibility-icon" />
              <Eye v-else class="login-visibility-icon" />
            </button>
          </div>
        </div>
        <div class="login-form-options">
          <label class="login-remember-label">
            <Checkbox :model-value="remember" @update:model-value="remember = Boolean($event)" />
            记住我
          </label>
          <span class="login-account-note">账号由管理员初始化</span>
        </div>
        <p v-if="error" class="login-error">{{ error }}</p>
        <Button type="submit" class-name="login-submit" :disabled="auth.isLoading">
          {{ auth.isLoading ? '正在登录...' : '登录' }}
        </Button>
      </form>
    </div>
  </div>
</template>

<style scoped>
:where(.login-page):is(.login-page) {
  position: relative;
  display: flex;
  min-height: 100vh;
  align-items: center;
  justify-content: center;
  padding-left: 1rem;
  padding-right: 1rem;
}

:where(.login-backdrop):is(.login-backdrop) {
  position: absolute;
  inset: 0px;
  background-image: linear-gradient(to bottom right, var(--tw-gradient-stops));
  --tw-gradient-from: #f8fafc var(--tw-gradient-from-position);
  --tw-gradient-stops: var(--tw-gradient-from), rgb(239 246 255 / 0.5) var(--tw-gradient-via-position), var(--tw-gradient-to);
  --tw-gradient-to: #dbeafe var(--tw-gradient-to-position);
}

:where(.login-backdrop):is(.login-backdrop):is(.dark *) {
  --tw-gradient-from: #020617 var(--tw-gradient-from-position);
  --tw-gradient-stops: var(--tw-gradient-from), #0f172a var(--tw-gradient-via-position), var(--tw-gradient-to);
  --tw-gradient-to: #0f172a var(--tw-gradient-to-position);
}

:where(.login-card):is(.login-card) {
  position: relative;
  z-index: 10;
  width: 100%;
  max-width: 28rem;
  border-radius: 1.5rem;
  border-width: 1px;
  border-color: hsl(var(--border) / 0.7);
  background-color: hsl(var(--background) / 0.8);
  padding: 2rem;
  --tw-shadow: 0 24px 60px -30px rgba(10, 10, 15, 0.65);
  --tw-shadow-colored: 0 24px 60px -30px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
  --tw-backdrop-blur: blur(8px);
  -webkit-backdrop-filter: var(--tw-backdrop-blur) var(--tw-backdrop-brightness) var(--tw-backdrop-contrast) var(--tw-backdrop-grayscale) var(--tw-backdrop-hue-rotate) var(--tw-backdrop-invert) var(--tw-backdrop-opacity) var(--tw-backdrop-saturate) var(--tw-backdrop-sepia);
  backdrop-filter: var(--tw-backdrop-blur) var(--tw-backdrop-brightness) var(--tw-backdrop-contrast) var(--tw-backdrop-grayscale) var(--tw-backdrop-hue-rotate) var(--tw-backdrop-invert) var(--tw-backdrop-opacity) var(--tw-backdrop-saturate) var(--tw-backdrop-sepia);
}

:where(.login-card-header):is(.login-card-header) {
  margin-bottom: 1.5rem;
}

:where(.login-title):is(.login-title) {
  font-family: 'Space Grotesk', ui-sans-serif, system-ui;
  font-size: 1.5rem;
  line-height: 2rem;
  font-weight: 600;
}

:where(.login-subtitle):is(.login-subtitle) {
  margin-top: 0.25rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.login-form):is(.login-form) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:where(.login-field):is(.login-field) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:where(.login-field-label):is(.login-field-label) {
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.025em;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.login-input-wrap):is(.login-input-wrap) {
  position: relative;
}

:where(.login-field-icon):is(.login-field-icon) {
  position: absolute;
  left: 0.75rem;
  top: 50%;
  height: 1rem;
  width: 1rem;
  --tw-translate-y: -50%;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.login-username-input):is(.login-username-input) {
  padding-left: 2.5rem;
}

:where(.login-password-input):is(.login-password-input) {
  padding-left: 2.5rem;
  padding-right: 2.5rem;
}

:where(.login-password-toggle):is(.login-password-toggle) {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  --tw-translate-y: -50%;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.login-visibility-icon):is(.login-visibility-icon) {
  height: 1rem;
  width: 1rem;
}

:where(.login-form-options):is(.login-form-options) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:where(.login-remember-label):is(.login-remember-label) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.login-account-note):is(.login-account-note) {
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.login-error):is(.login-error) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: hsl(var(--destructive));
}

:where(.login-submit):is(.login-submit) {
  width: 100%;
}
</style>
