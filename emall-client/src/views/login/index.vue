<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, EditPen, Hide, House, Key, Lock, Message, User, View } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { isAxiosError } from 'axios'
import request from '../../utils/request'
import { useUserStore } from '../../stores/user'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()

const modes = {
  login: { title: '欢迎回来', description: '登录你的 E-MALL 账号', action: '登录' },
  register: { title: '注册账号', description: '创建你的 E-MALL 账号', action: '立即注册' },
  forgot: { title: '找回密码', description: '通过账号绑定的邮箱验证身份', action: '重置密码' }
}
type Mode = keyof typeof modes
const mode = computed(() => {
  const value = route.query.mode
  return value === 'register' || value === 'forgot' ? value : 'login'
})
const copy = computed(() => modes[mode.value])
const form = ref<HTMLFormElement>()
const showPassword = ref(false)
const loading = ref(false)
const sending = ref(false)
const error = ref('')
const countdown = ref(0)
const sentTo = ref('')
const email = ref('')
const coolingDown = computed(() => countdown.value > 0 && sentTo.value === email.value.toLowerCase())
let timer: ReturnType<typeof setInterval>

function switchMode(next: Mode) {
  return router.replace({
    name: 'Login',
    query: { ...route.query, mode: next === 'login' ? undefined : next }
  })
}

watch(mode, async () => {
  error.value = ''
  email.value = ''
  showPassword.value = false
  await nextTick()
  form.value?.querySelector('input')?.focus()
})

async function sendCode() {
  const field = form.value?.querySelector<HTMLInputElement>('[name="email"]')
  if (sending.value || coolingDown.value || !field?.reportValidity()) return

  sending.value = true
  error.value = ''
  try {
    const recipient = email.value
    await request.post('/user/sendCode', null, { params: { email: recipient } })
    ElMessage.success('验证码已发送，请查收邮件')
    sentTo.value = recipient.toLowerCase()
    countdown.value = 60
    clearInterval(timer)
    timer = setInterval(() => {
      if (--countdown.value === 0) clearInterval(timer)
    }, 1000)
  } catch {
    // 请求拦截器已显示发送失败的原因。
  } finally {
    sending.value = false
  }
}

async function submit() {
  if (loading.value || sending.value || !form.value) return
  const fields = new FormData(form.value)
  const username = String(fields.get('username') ?? '')
  const password = String(fields.get('password') ?? '')
  const code = String(fields.get('code') ?? '')
  error.value = ''
  loading.value = true
  try {
    if (mode.value === 'login') {
      const { token, user } = await request.post('/user/login', { username, password })
      userStore.setLogin(token, user)
      ElMessage.success(`欢迎回到易商城，${user.nickname || user.username}！`)
      const challenge = route.query.ragentChallenge
      if (typeof challenge === 'string' && /^[a-f0-9]{64}$/.test(challenge)) {
        await router.replace({ name: 'RagentSso', query: { challenge } })
      } else {
        await router.replace('/')
      }
    } else {
      const verification = { email: email.value, code, password }
      if (mode.value === 'register') {
        const nickname = String(fields.get('nickname') ?? '').trim()
        await request.post('/user/register', { ...verification, username: username.trim(), nickname })
        ElMessage.success('注册成功，请使用新账号登录')
      } else {
        await request.post('/user/resetPassword', verification)
        ElMessage.success('密码重置成功，请使用新密码登录')
      }
      await switchMode('login')
    }
  } catch (cause) {
    // 登录页上的 401 不触发全局提示，保留表单并就地反馈。
    if (isAxiosError(cause) && cause.response?.status === 401) {
      error.value = '账号或密码错误，请重新输入'
      form.value?.querySelector<HTMLInputElement>('[name="password"]')?.select()
    }
  } finally {
    loading.value = false
  }
}

onUnmounted(() => clearInterval(timer))
</script>

<template>
  <div class="auth-page" lang="zh-CN">
    <header>
      <div class="topbar">
        <router-link to="/" class="brand">
          <h1>E-MALL</h1>
          <span>全球严选 · 品质电商</span>
        </router-link>
        <router-link to="/" class="home-link">
          <House aria-hidden="true" />返回商城首页
        </router-link>
      </div>
    </header>

    <main>
      <div class="showcase" aria-hidden="true">
        <p>把喜欢，<span>带回家</span></p>
        <img src="../../assets/login-shopping.webp" alt="" width="1536" height="1024">
      </div>

      <section :class="['panel', mode]" aria-labelledby="auth-title">
        <h2 id="auth-title">{{ copy.title }}</h2>
        <p class="description">{{ copy.description }}</p>
        <form :key="mode" ref="form" :aria-busy="loading" @submit.prevent="submit" @input="error = ''">
          <div v-if="mode !== 'forgot'">
            <label for="username">账号</label>
            <div class="control">
              <User aria-hidden="true" />
              <input
                id="username" name="username" autocomplete="username" autocapitalize="none"
                :placeholder="mode === 'login' ? '请输入登录账号' : '请输入 3–50 个字符'"
                required :minlength="mode === 'login' ? 1 : 3" maxlength="50" pattern=".*\S.*"
              >
            </div>
          </div>
          <div v-if="mode === 'register'">
            <label for="nickname">昵称</label>
            <div class="control">
              <EditPen aria-hidden="true" />
              <input id="nickname" name="nickname" autocomplete="nickname" placeholder="请输入昵称" required maxlength="50" pattern=".*\S.*">
            </div>
          </div>
          <template v-if="mode !== 'login'">
            <div>
              <label for="email">邮箱</label>
              <div class="control">
                <Message aria-hidden="true" />
                <input
                  id="email" v-model.trim="email" type="email" name="email" autocomplete="email"
                  :placeholder="mode === 'register' ? '请输入常用邮箱' : '请输入账号绑定的邮箱'"
                  required maxlength="254" :readonly="sending"
                >
              </div>
            </div>
            <div>
              <label for="code">邮箱验证码</label>
              <div class="control">
                <Key aria-hidden="true" />
                <input
                  id="code" name="code" autocomplete="one-time-code" inputmode="numeric"
                  placeholder="6 位数字" required maxlength="6" pattern="[0-9]{6}" title="请输入 6 位数字验证码"
                >
                <button type="button" class="send" :disabled="coolingDown || sending || loading" @click="sendCode">
                  {{ sending ? '发送中…' : coolingDown ? countdown + ' 秒后重试' : '获取验证码' }}
                </button>
              </div>
            </div>
          </template>
          <div class="password-field">
            <label for="password">{{ mode === 'forgot' ? '新密码' : '密码' }}</label>
            <div class="control">
              <Lock aria-hidden="true" />
              <input
                id="password" name="password" :type="showPassword ? 'text' : 'password'"
                :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
                :placeholder="mode === 'login' ? '请输入登录密码' : '请输入 8–72 个字符'"
                required :minlength="mode === 'login' ? 1 : 8" maxlength="72" pattern=".*\S.*"
                :aria-invalid="!!error"
                :aria-describedby="error ? 'login-error' : undefined"
              >
              <button type="button" class="reveal" :aria-label="showPassword ? '隐藏密码' : '显示密码'" @click="showPassword = !showPassword">
                <Hide v-if="showPassword" aria-hidden="true" />
                <View v-else aria-hidden="true" />
              </button>
            </div>
            <button v-if="mode === 'login'" class="forgot-link" type="button" :disabled="loading" @click="switchMode('forgot')">忘记密码？</button>
            <p v-if="error" id="login-error" role="alert">{{ error }}</p>
          </div>

          <label v-if="mode === 'register'" class="consent">
            <input type="checkbox" required>
            我已阅读并同意《用户服务协议》和《隐私政策》
          </label>

          <button type="submit" class="submit" :disabled="loading || sending">
            {{ loading ? '提交中…' : copy.action }}
            <ArrowRight v-if="!loading" aria-hidden="true" />
          </button>
        </form>

        <div class="switch">
          <template v-if="mode === 'login'">
            还没有账号？<button type="button" :disabled="loading" @click="switchMode('register')">免费注册</button>
          </template>
          <template v-else>
            {{ mode === 'register' ? '已有账号？' : '' }}
            <button type="button" :disabled="loading || sending" @click="switchMode('login')">返回登录</button>
          </template>
        </div>
        <p v-if="mode === 'login'" class="notice">登录即表示同意《用户服务协议》和《隐私政策》</p>
      </section>
    </main>

    <footer>© 2026 E-MALL Platform. All Rights Reserved.</footer>
  </div>
</template>

<style scoped src="../../../../shared/emall-auth.css"></style>
<style scoped>
.password-field { display: grid; grid-template-columns: minmax(0, 1fr) auto; }
.password-field .control, .password-field p { grid-column: 1 / -1; }
.forgot-link { grid-area: 1 / 2; font-size: 13px; min-height: 40px; margin-block: -10px; font-weight: 500; }
.send { font-size: 13px; min-height: 44px; padding: 0 12px; }
.consent { justify-content: start; text-wrap: pretty; font-size: 13px; font-weight: 400; cursor: pointer; }
.consent input { flex: none; accent-color: var(--blue); width: 16px; height: 16px; margin: 0 7px 0 0; }
.switch { margin-top: 16px; text-align: center; color: var(--muted); }
.switch button { min-height: 44px; margin-left: 4px; }
.notice { margin-top: 6px; text-align: center; color: var(--em-text-tertiary); font-size: 12px; text-wrap: balance; }
.register { padding-block: 26px 16px; }
.register form { gap: 13px; margin-top: 20px; }
.register .control { height: 46px; margin-top: 5px; }
.register .switch { margin-top: 6px; }

@media (max-width: 820px) {
  .login::before {
    content: '';
    float: right;
    width: 33%;
    max-width: 106px;
    aspect-ratio: 3 / 2;
    background: url('../../assets/login-shopping.webp') center / contain no-repeat;
  }
  .register { padding-block: 22px 12px; }
}
</style>
