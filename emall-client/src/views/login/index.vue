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

<style scoped>
.auth-page {
  --blue: #036da4;
  --muted: #526780;
  min-height: 100vh;
  min-height: 100svh;
  display: flex;
  flex-direction: column;
  color: var(--em-text-primary);
  background:
    radial-gradient(ellipse at 25% 65%, #bde7ff, transparent 55%),
    linear-gradient(115deg, #e3f5ff, #f6fbff 65%, #dcefff);
  position: relative;
  isolation: isolate;
  overflow: clip;
  font-size: 14px;
  line-height: 1.5;
}

.auth-page *, .auth-page *::before, .auth-page *::after { box-sizing: border-box; }
h1, h2, p { margin: 0; }
svg { width: 20px; height: 20px; flex: none; }

/* 两条浅色弧线延续商城的天空蓝背景。 */
.auth-page::before, .auth-page::after {
  content: '';
  position: absolute;
  z-index: -1;
  border-radius: 50%;
  border: 2px solid #ffffffa6;
  background: linear-gradient(180deg, #ffffff66, transparent 38%);
  width: 145%;
  height: 90%;
  top: 73%;
  left: -25%;
  transform: rotate(-9deg);
}
.auth-page::after {
  top: 79%;
  left: -34%;
  transform: rotate(9deg);
}

header { background: var(--em-bg-card); border-bottom: 1px solid #d9edfa; }
.topbar, main {
  width: min(1200px, 90%);
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.topbar { min-height: 88px; }
.brand h1 {
  font-size: 32px;
  font-weight: 900;
  letter-spacing: 1.5px;
  line-height: 1;
  background: linear-gradient(to right, #0284c7, #38bdf8);
  background-clip: text;
  color: transparent;
}
.brand span {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: var(--em-text-tertiary);
  letter-spacing: 1px;
}
.home-link {
  color: var(--em-text-secondary);
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
}
.home-link svg { width: 17px; height: 17px; }
.home-link:hover { color: var(--blue); }

main {
  flex: 1;
  max-width: 1040px;
  gap: 6%;
  padding: 40px 0;
}
.showcase { width: 50%; text-align: center; }
.showcase p {
  color: #123964;
  font-size: clamp(32px, 3.2vw, 46px);
  font-weight: 800;
  letter-spacing: .06em;
  line-height: 1.35;
}
.showcase span { color: #0284c7; position: relative; }
.showcase span::after {
  content: '';
  position: absolute;
  inset: 100% 0 auto -3%;
  height: 16px;
  border-top: 5px solid #ffca4e;
  border-radius: 50%;
  transform: rotate(-3deg);
}
.showcase img {
  display: block;
  width: 100%;
  height: auto;
  margin: 42px auto 0;
  filter: drop-shadow(0 24px 20px rgb(3 105 161 / 14%));
}
.panel {
  width: min(46%, 440px);
  background: var(--em-bg-card);
  border-radius: var(--em-radius-xl);
  box-shadow: 0 20px 64px -14px rgb(16 105 169 / 20%), 0 2px 8px rgb(16 105 169 / 4%);
  padding: 40px 42px 28px;
}
h2 { font-size: 30px; line-height: 1.4; letter-spacing: .03em; }
.description { margin-top: 6px; color: var(--muted); font-size: 15px; }
form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; margin-top: 32px; }
label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #263b54;
  font-weight: 600;
}
button, input { font: inherit; }
button {
  color: var(--blue);
  font-weight: 600;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  transition: color var(--em-transition-fast), box-shadow var(--em-transition-fast);
}
button:hover:not(:disabled) { color: #075985; text-decoration: underline; }
button:disabled { opacity: .65; cursor: default; }
button:focus-visible, a:focus-visible, input[type="checkbox"]:focus-visible {
  outline: 3px solid #0284c7;
  outline-offset: 3px;
  border-radius: var(--em-radius-xs);
}
.password-field { display: grid; grid-template-columns: minmax(0, 1fr) auto; }
.password-field .control, .password-field p { grid-column: 1 / -1; }
.forgot-link { grid-area: 1 / 2; font-size: 13px; min-height: 40px; margin-block: -10px; font-weight: 500; }
.control {
  height: 50px;
  display: flex;
  gap: 10px;
  align-items: center;
  padding-left: 14px;
  margin-top: 8px;
  color: var(--muted);
  background: #f9fcff;
  border: 1px solid #7a91ab;
  border-radius: var(--em-radius-md);
  transition: border-color var(--em-transition-fast), box-shadow var(--em-transition-fast);
}
.control:hover { border-color: var(--blue); }
.control:focus-within {
  color: var(--blue);
  background: white;
  border-color: #0284c7;
  box-shadow: 0 0 0 3px #e0f2fe;
}
.control input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: none;
  background: transparent;
  outline: none;
  color: var(--em-text-primary);
}
.control input:last-child { margin-right: 12px; }
.control input::placeholder { color: #62748a; }
.reveal { display: grid; place-items: center; color: var(--muted); width: 46px; height: 44px; }
.send { font-size: 13px; min-height: 44px; padding: 0 12px; }
[role="alert"] { margin-top: 6px; color: var(--em-danger-hover); font-size: 13px; }
.consent { justify-content: start; text-wrap: pretty; font-size: 13px; font-weight: 400; cursor: pointer; }
.consent input { flex: none; accent-color: var(--blue); width: 16px; height: 16px; margin: 0 7px 0 0; }
.submit {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: center;
  height: 50px;
  margin-top: 6px;
  background: linear-gradient(110deg, #027bb9, #036da4);
  box-shadow: 0 6px 16px rgb(2 132 199 / 18%);
  border-radius: var(--em-radius-md);
  color: white;
  font-size: 17px;
  letter-spacing: .06em;
}
.submit svg { width: 18px; height: 18px; }
.submit:hover:not(:disabled) {
  color: white;
  background: var(--blue);
  text-decoration: none;
  box-shadow: 0 6px 18px rgb(2 132 199 / 28%);
}
.submit:active:not(:disabled) { box-shadow: none; }
.switch { margin-top: 16px; text-align: center; color: var(--muted); }
.switch button { min-height: 44px; margin-left: 4px; }
.notice { margin-top: 6px; text-align: center; color: var(--em-text-tertiary); font-size: 12px; text-wrap: balance; }
.register { padding-block: 26px 16px; }
.register form { gap: 13px; margin-top: 20px; }
.register .control { height: 46px; margin-top: 5px; }
.register .switch { margin-top: 6px; }
footer { padding: 20px 12px 26px; font-size: 12px; text-align: center; color: var(--muted); }

@media (max-width: 1024px) {
  .panel { padding-inline: 30px; }
  main { gap: 4%; }
}
@media (max-width: 820px) {
  .topbar { min-height: 72px; }
  .brand h1 { font-size: 26px; }
  .brand span { font-size: 10px; }
  .home-link { gap: 6px; font-size: 13px; }
  main { justify-content: center; padding: 24px 0; }
  .showcase { display: none; }
  .panel { width: min(100%, 440px); padding: 30px min(6%, 32px) 20px; }
  .login::before {
    content: '';
    float: right;
    width: 33%;
    max-width: 106px;
    aspect-ratio: 3 / 2;
    background: url('../../assets/login-shopping.webp') center / contain no-repeat;
  }
  .register { padding-block: 22px 12px; }
  h2 { font-size: 26px; }
  form { margin-top: 26px; gap: 18px; }
  .control input { font-size: 16px; }
  .control input::placeholder { font-size: 14px; }
  footer { padding-block: 12px 20px; }
}
@media (prefers-reduced-motion: reduce) {
  button, .control { transition: none; }
}
</style>
