<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { isAxiosError } from 'axios'
import { ElMessage } from 'element-plus'
import { ArrowRight, Hide, House, Lock, User, View, Warning } from '@element-plus/icons-vue'
import { useAdminStore } from '../../stores/admin'
import request from '../../utils/request'

interface AdminSession {
  token: string
  user: { id: number; username: string; nickname?: string; role: number; status: number }
}

const router = useRouter()
const adminStore = useAdminStore()
const mallUrl = new URL(window.location.origin)
mallUrl.port = '5173'
const mallOrigin = import.meta.env.VITE_MALL_ORIGIN?.trim() || mallUrl.origin

const username = ref('')
const password = ref('')
const passwordField = ref<HTMLInputElement>()
const showPassword = ref(false)
const loading = ref(false)
const error = ref('')

async function handleLogin() {
  if (loading.value) return
  error.value = ''
  loading.value = true
  try {
    const result = await request.post<AdminSession | { data: AdminSession }>('/user/adminLogin', {
      username: username.value,
      password: password.value
    })
    const session = result && typeof result === 'object' && 'data' in result ? result.data : result
    const token = session?.token
    const user = session?.user
    if (typeof token !== 'string' || !token.trim() || !user?.id || !user.username) {
      error.value = '登录信息不完整，请稍后重试'
      return
    }
    if (user.status === 0 || (user.role !== 1 && user.role !== 2)) {
      error.value = '此账号无法访问管理后台，请联系系统管理员'
      return
    }
    adminStore.setAdminLogin(token, user)
    ElMessage.success(`欢迎回来，${user.nickname || user.username}！`)
    await router.replace('/dashboard')
  } catch (cause) {
    const response = isAxiosError(cause) ? cause.response : undefined
    if (response?.status === 401) {
      error.value = '账号或密码错误，请重新输入'
      passwordField.value?.select()
    } else if (response?.status === 403) {
      error.value = '此账号无法访问管理后台，请联系系统管理员'
    } else {
      error.value = '暂时无法登录，请检查网络或稍后重试'
    }
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-page" lang="zh-CN">
    <header>
      <div class="topbar">
        <a :href="mallOrigin" class="brand">
          <h1>E-MALL</h1>
          <span>全球严选 · 品质电商</span>
        </a>
        <a :href="mallOrigin" class="home-link">
          <House aria-hidden="true" />返回商城首页
        </a>
      </div>
    </header>

    <main>
      <div class="showcase" aria-hidden="true">
        <p>经营数据，<span>一目了然</span></p>
        <img src="../../assets/login-operations.webp" alt="" width="1536" height="1024">
      </div>

      <section class="panel" aria-labelledby="auth-title">
        <h2 id="auth-title">E-MALL 管理后台</h2>
        <p class="description">请使用管理员账号登录</p>
        <form :aria-busy="loading" @submit.prevent="handleLogin" @input="error = ''">
          <div>
            <label for="username">账号</label>
            <div class="control">
              <User aria-hidden="true" />
              <input
                id="username" v-model="username" name="username" placeholder="请输入管理员账号"
                autocomplete="username" autocapitalize="none" required maxlength="50" pattern=".*\S.*"
              >
            </div>
          </div>
          <div>
            <label for="password">密码</label>
            <div class="control">
              <Lock aria-hidden="true" />
              <input
                id="password" ref="passwordField" v-model="password" name="password"
                :type="showPassword ? 'text' : 'password'" placeholder="请输入管理员密码"
                autocomplete="current-password" required maxlength="72" pattern=".*\S.*"
                :aria-describedby="error ? 'login-error' : undefined"
              >
              <button
                type="button" class="reveal" :aria-label="showPassword ? '隐藏密码' : '显示密码'"
                @click="showPassword = !showPassword"
              >
                <Hide v-if="showPassword" aria-hidden="true" />
                <View v-else aria-hidden="true" />
              </button>
            </div>
            <p v-if="error" id="login-error" role="alert">{{ error }}</p>
          </div>

          <button type="submit" class="submit" :disabled="loading">
            {{ loading ? '登录中…' : '安全登录' }}
            <ArrowRight v-if="!loading" aria-hidden="true" />
          </button>
        </form>

        <p class="notice"><Warning aria-hidden="true" />请勿在公共设备上保存密码</p>
      </section>
    </main>

    <footer>© 2026 E-MALL Platform. All Rights Reserved.</footer>
  </div>
</template>

<style scoped src="../../../../shared/emall-auth.css"></style>
<style scoped>
.auth-page {
  color-scheme: light;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial,
    "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  font-synthesis: weight;
}
a { text-decoration: none; }
h1, h2 { font-family: inherit; }
h2 { font-weight: 700; color: inherit; }
.notice {
  margin-top: 24px;
  color: var(--muted);
  font-size: 13px;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
}
.notice svg { height: 16px; width: 16px; }
@media (max-width: 820px) {
  .panel::before {
    content: '';
    float: right;
    width: 28%;
    max-width: 98px;
    aspect-ratio: 3 / 2;
    background: url('../../assets/login-operations.webp') center / contain no-repeat;
  }
  h2 { font-size: clamp(20px, 6vw, 26px); }
}
</style>
