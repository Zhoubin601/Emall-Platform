<script setup lang="ts">
defineOptions({
  name: 'WelcomeScreen',
  inheritAttrs: false
})
import { computed, shallowRef } from 'vue'
import type { LucideIcon } from 'lucide-vue-next'
import { refSetter, mountEffect, watchEffectWithCleanup } from '@/composables/component'
import { ArrowUpRight, BookOpen, Bot, Brain, Check, Lightbulb, Send, Square } from 'lucide-vue-next'
import { cn } from '@/lib/utils'
import { listSampleQuestions } from '@/services/sampleQuestionService'
import { useChatStore } from '@/stores/chatStore'
type PromptPreset = {
  id?: string
  title: string
  description: string
  prompt: string
  icon: LucideIcon
}
const PRESET_ICONS = [BookOpen, Check, Lightbulb]
const DEFAULT_PRESETS: PromptPreset[] = [
  {
    title: '内容总结',
    description: '提炼 3-5 条关键信息与行动点',
    prompt: '请帮我总结以下内容，并列出3-5条要点：',
    icon: BookOpen
  },
  {
    title: '任务拆解',
    description: '把目标拆成可执行步骤与优先级',
    prompt: '请把下面需求拆解为步骤，并给出优先级和里程碑：',
    icon: Check
  },
  {
    title: '灵感扩展',
    description: '给出多个方案并比较优缺点',
    prompt: '围绕以下主题给出5-8个方案，并注明优缺点：',
    icon: Lightbulb
  }
]
const value = shallowRef(''),
  setValue = refSetter(value)
const isFocused = shallowRef(false),
  setIsFocused = refSetter(isFocused)
const promptPresets = shallowRef<PromptPreset[]>(DEFAULT_PRESETS),
  setPromptPresets = refSetter(promptPresets)
const isComposingRef = shallowRef(false)
const textareaRef = shallowRef<HTMLTextAreaElement | null>(null)
const _store = useChatStore()
const focusInput = () => {
  const el = textareaRef.value
  if (!el) return
  el.focus({
    preventScroll: true
  })
}
const adjustHeight = () => {
  const el = textareaRef.value
  if (!el) return
  el.style.height = 'auto'
  const next = Math.min(el.scrollHeight, 160)
  el.style.height = `${next}px`
}
const applyPreset = (prompt: string) => {
  if (_store.isStreaming) return
  setValue(prompt)
  focusInput()
}
const handleSubmit = async () => {
  if (_store.isStreaming) {
    _store.cancelGeneration()
    focusInput()
    return
  }
  if (!value.value.trim()) return
  const next = value.value
  setValue('')
  focusInput()
  await _store.sendMessage(next)
  focusInput()
}
const hasContent = computed(() => value.value.trim().length > 0)
watchEffectWithCleanup(
  () => {
    adjustHeight()
  },
  () => [value.value, adjustHeight]
)
mountEffect(() => {
  let active = true
  const loadPresets = async () => {
    const data = await listSampleQuestions().catch(() => null)
    if (!active || !data || data.length === 0) {
      return
    }
    const mapped = data
      .filter((item) => item.question && item.question.trim())
      .slice(0, 3)
      .map((item, index) => {
        const question = item.question.trim()
        const title =
          item.title?.trim() ||
          (question.length > 12 ? `${question.slice(0, 12)}...` : question) ||
          `推荐问法 ${index + 1}`
        const description = item.description?.trim() || '直接点选即可开始对话'
        return {
          id: item.id,
          title,
          description,
          prompt: question,
          icon: PRESET_ICONS[index % PRESET_ICONS.length]
        }
      })
    if (mapped.length > 0) {
      setPromptPresets(mapped)
    }
  }
  loadPresets()
  return () => {
    active = false
  }
})
</script>

<template>
  <div class="welcome-screen-content">
    <div
      aria-hidden="true"
      class="welcome-screen-section"
    ></div>
    <div
      aria-hidden="true"
      class="welcome-screen-section-2"
    ></div>
    <div
      aria-hidden="true"
      class="welcome-screen-section-3"
    ></div>
    <div
      aria-hidden="true"
      class="welcome-screen-section-4"
    ></div>
    <div class="welcome-screen-section-5">
      <div class="welcome-screen-intro">
        <span
          class="welcome-screen-label"
        >
          <Bot class="welcome-screen-bot" />
          RAG 智能问答
        </span>
        <h1
          class="welcome-screen-heading"
        >
          把问题变成<span class="text-gradient">清晰答案</span>
        </h1>
        <p class="welcome-screen-text"
          >结构化提问、知识检索与深度思考，一次对话给出可执行方案</p
        >
      </div>
      <div
        class="welcome-screen-fade-in welcome-screen-composer"
      >
        <div
          :class="
            cn(
              'welcome-screen-stack',
              isFocused ? 'welcome-screen-section-8' : 'welcome-screen-section-9'
            )
          "
        >
          <div class="welcome-screen-section-10">
            <textarea
              ref="textareaRef"
              :value="value"
              :onInput="(event: InputEvent) => setValue((event.target as HTMLInputElement).value)"
              :placeholder="_store.deepThinkingEnabled ? '输入需要深度分析的问题...' : '输入你的问题...'"
              class="welcome-screen-textarea"
              :rows="1"
              @focus="() => setIsFocused(true)"
              @blur="() => setIsFocused(false)"
              @compositionstart="
                () => {
                  isComposingRef = true
                }
              "
              @compositionend="
                () => {
                  isComposingRef = false
                }
              "
              :onKeydown="
                (event: KeyboardEvent) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    const nativeEvent = event as KeyboardEvent
                    if (nativeEvent.isComposing || isComposingRef || nativeEvent.keyCode === 229) {
                      return
                    }
                    event.preventDefault()
                    handleSubmit()
                  }
                }
              "
              aria-label="发送消息"
            ></textarea>
            <div
              class="welcome-screen-section-11"
            ></div>
          </div>
          <div class="welcome-screen-row">
            <button
              type="button"
              @click="() => _store.setDeepThinkingEnabled(!_store.deepThinkingEnabled)"
              :disabled="_store.isStreaming"
              :aria-pressed="_store.deepThinkingEnabled"
              :class="
                cn(
                  'welcome-screen-button',
                  _store.deepThinkingEnabled
                    ? 'welcome-screen-button-2'
                    : 'welcome-screen-button-3',
                  _store.isStreaming && 'welcome-screen-button-4'
                )
              "
            >
              <span class="welcome-screen-marker">
                <Brain :class="cn('welcome-screen-bot', _store.deepThinkingEnabled && 'welcome-screen-brain')" />
                深度思考
                <template v-if="_store.deepThinkingEnabled">
                  <span class="welcome-screen-marker-2"></span>
                </template>
              </span>
            </button>
            <button
              type="button"
              @click="handleSubmit"
              :disabled="!hasContent && !_store.isStreaming"
              :aria-label="_store.isStreaming ? '停止生成' : '发送消息'"
              :class="
                cn(
                  'welcome-screen-button-5',
                  _store.isStreaming
                    ? 'welcome-screen-button-6'
                    : hasContent
                      ? 'welcome-screen-button-7'
                      : 'welcome-screen-button-8'
                )
              "
            >
              <template v-if="_store.isStreaming">
                <Square class="welcome-screen-square" />
              </template>
              <template v-else>
                <Send class="welcome-screen-square" />
              </template>
            </button>
          </div>
        </div>
        <template v-if="_store.deepThinkingEnabled">
          <p class="welcome-screen-text-2">
            <span class="welcome-screen-marker-3">
              <Lightbulb class="welcome-screen-bot" />
              深度思考模式已开启，AI将进行更深入的分析推理
            </span>
          </p>
        </template>
        <p class="welcome-screen-text-3">
          <kbd class="welcome-screen-kbd">Enter</kbd>
          {{ ' 发送' }}<span class="welcome-screen-marker-4">·</span>
          <kbd class="welcome-screen-kbd">Shift + Enter</kbd>
          {{ ' 换行' }}
          <template v-if="_store.isStreaming">
            <span class="welcome-screen-marker-5">生成中...</span>
          </template>
        </p>
      </div>
      <div
        class="welcome-screen-fade-in welcome-screen-starters"
      >
        <div
          class="welcome-screen-row-2"
        >
          <span class="welcome-screen-marker-6"></span>
          试试这些开场
          <span class="welcome-screen-marker-6"></span>
        </div>
        <div class="welcome-screen-grid">
          <button
            v-for="preset in promptPresets"
            :key="preset.id ?? preset.title"
            type="button"
            @click="() => applyPreset(preset.prompt)"
            :disabled="_store.isStreaming"
            :class="
              cn(
                'group welcome-screen-button-9',
                _store.isStreaming && 'welcome-screen-button-4'
              )
            "
          >
            <div class="welcome-screen-row-3">
              <span
                class="welcome-screen-label-2"
              >
                <component :is="preset.icon" class="welcome-screen-square" />
              </span>
              <div>
                <p class="welcome-screen-text-4">{{ preset.title }}</p>
                <p class="welcome-screen-text-5">{{ preset.description }}</p>
              </div>
            </div>
            <div class="welcome-screen-row-4">
              <span class="welcome-screen-marker-7">推荐问法：{{ preset.prompt }}</span>
              <ArrowUpRight
                class="welcome-screen-arrow-up-right"
              />
            </div>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
:where(.welcome-screen-content):is(.welcome-screen-content) {
  position: relative;
  display: flex;
  min-height: 100%;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 4rem;
  padding-bottom: 4rem;
}

:where(.welcome-screen-section):is(.welcome-screen-section) {
  pointer-events: none;
  position: absolute;
  inset: 0px;
  background-image: linear-gradient(to bottom right, var(--tw-gradient-stops));
  --tw-gradient-from: #F8FAFC var(--tw-gradient-from-position);
  --tw-gradient-stops: var(--tw-gradient-from), #fff var(--tw-gradient-via-position), var(--tw-gradient-to);
  --tw-gradient-to: #EFF6FF var(--tw-gradient-to-position);
}

:where(.welcome-screen-section-2):is(.welcome-screen-section-2) {
  pointer-events: none;
  position: absolute;
  inset: 0px;
  background-image: linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px);
  opacity: 0.4;
  background-size: 40px 40px;
}

:where(.welcome-screen-section-3):is(.welcome-screen-section-3) {
  pointer-events: none;
  position: absolute;
  top: -8rem;
  right: -40px;
  height: 18rem;
  width: 18rem;
  animation: float 6s ease-in-out infinite;
  border-radius: 9999px;
  background-image: radial-gradient(var(--tw-gradient-stops));
  --tw-gradient-from: rgb(191 219 254 / 0.6) var(--tw-gradient-from-position);
  --tw-gradient-stops: var(--tw-gradient-from), transparent var(--tw-gradient-via-position), var(--tw-gradient-to);
  --tw-gradient-to: transparent var(--tw-gradient-to-position);
  --tw-blur: blur(64px);
  filter: var(--tw-blur) var(--tw-brightness) var(--tw-contrast) var(--tw-grayscale) var(--tw-hue-rotate) var(--tw-invert) var(--tw-saturate) var(--tw-sepia) var(--tw-drop-shadow);
}

:where(.welcome-screen-section-4):is(.welcome-screen-section-4) {
  pointer-events: none;
  position: absolute;
  bottom: -9rem;
  left: -80px;
  height: 20rem;
  width: 20rem;
  animation: float 6s ease-in-out infinite;
  border-radius: 9999px;
  background-image: radial-gradient(var(--tw-gradient-stops));
  --tw-gradient-from: rgb(253 230 138 / 0.4) var(--tw-gradient-from-position);
  --tw-gradient-stops: var(--tw-gradient-from), transparent var(--tw-gradient-via-position), var(--tw-gradient-to);
  --tw-gradient-to: transparent var(--tw-gradient-to-position);
  --tw-blur: blur(64px);
  filter: var(--tw-blur) var(--tw-brightness) var(--tw-contrast) var(--tw-grayscale) var(--tw-hue-rotate) var(--tw-invert) var(--tw-saturate) var(--tw-sepia) var(--tw-drop-shadow);
}

:where(.welcome-screen-section-5):is(.welcome-screen-section-5) {
  position: relative;
  width: 100%;
  max-width: 860px;
}

:where(.welcome-screen-intro):is(.welcome-screen-intro) {
  animation: fade-up 0.35s ease-out both;
  text-align: center;
  opacity: 0;
}

:where(.welcome-screen-label):is(.welcome-screen-label) {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 9999px;
  border-width: 1px;
  border-color: rgb(255 255 255 / 0.7);
  background-color: rgb(255 255 255 / 0.7);
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.25rem;
  padding-bottom: 0.25rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
  --tw-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  --tw-shadow-colored: 0 1px 2px 0 var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.welcome-screen-bot):is(.welcome-screen-bot) {
  height: 0.875rem;
  width: 0.875rem;
}

:where(.welcome-screen-heading):is(.welcome-screen-heading) {
  margin-top: 1rem;
  font-family: 'Space Grotesk', ui-sans-serif, system-ui;
  font-size: 2.25rem;
  line-height: 1.25;
  letter-spacing: -0.025em;
  --tw-text-opacity: 1;
  color: rgb(17 24 39 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-text):is(.welcome-screen-text) {
  margin-top: 1rem;
  font-size: 1rem;
  line-height: 1.5rem;
  --tw-text-opacity: 1;
  color: rgb(75 85 99 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-fade-in):is(.welcome-screen-fade-in) {
  margin-top: 2.5rem;
  animation: fade-up 0.35s ease-out both;
  opacity: 0;
}

.welcome-screen-composer {
  animation-delay: 80ms;
}

.welcome-screen-starters {
  animation-delay: 160ms;
}

:where(.welcome-screen-stack):is(.welcome-screen-stack) {
  position: relative;
  display: flex;
  flex-direction: column;
  border-radius: 1.5rem;
  border-width: 1px;
  border-color: rgb(255 255 255 / 0.7);
  background-color: rgb(255 255 255 / 0.8);
  padding-left: 1.25rem;
  padding-right: 1.25rem;
  padding-top: 1rem;
  padding-bottom: 0.75rem;
  --tw-shadow: 0 24px 60px -30px rgba(10, 10, 15, 0.65);
  --tw-shadow-colored: 0 24px 60px -30px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
  --tw-backdrop-blur: blur(24px);
  -webkit-backdrop-filter: var(--tw-backdrop-blur) var(--tw-backdrop-brightness) var(--tw-backdrop-contrast) var(--tw-backdrop-grayscale) var(--tw-backdrop-hue-rotate) var(--tw-backdrop-invert) var(--tw-backdrop-opacity) var(--tw-backdrop-saturate) var(--tw-backdrop-sepia);
  backdrop-filter: var(--tw-backdrop-blur) var(--tw-backdrop-brightness) var(--tw-backdrop-contrast) var(--tw-backdrop-grayscale) var(--tw-backdrop-hue-rotate) var(--tw-backdrop-invert) var(--tw-backdrop-opacity) var(--tw-backdrop-saturate) var(--tw-backdrop-sepia);
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 200ms;
}

:where(.welcome-screen-section-8):is(.welcome-screen-section-8) {
  --tw-border-opacity: 1;
  border-color: rgb(191 219 254 / var(--tw-border-opacity, 1));
  --tw-shadow: 0 0 0 1px rgba(59, 130, 246, 0.2), 0 16px 40px rgba(59, 130, 246, 0.25);
  --tw-shadow-colored: 0 0 0 1px var(--tw-shadow-color), 0 16px 40px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.welcome-screen-section-9):is(.welcome-screen-section-9):hover {
  --tw-border-opacity: 1;
  border-color: rgb(212 212 212 / var(--tw-border-opacity, 1));
}

:where(.welcome-screen-section-10):is(.welcome-screen-section-10) {
  position: relative;
}

:where(.welcome-screen-textarea):is(.welcome-screen-textarea) {
  max-height: 10rem;
  min-height: 52px;
  width: 100%;
  resize: none;
  border-width: 0px;
  background-color: transparent;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  font-size: 15px;
  --tw-text-opacity: 1;
  color: rgb(31 41 55 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-textarea):is(.welcome-screen-textarea)::placeholder {
  --tw-text-opacity: 1;
  color: rgb(156 163 175 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-textarea):is(.welcome-screen-textarea):focus {
  outline: 2px solid transparent;
  outline-offset: 2px;
}

:where(.welcome-screen-section-11):is(.welcome-screen-section-11) {
  pointer-events: none;
  position: absolute;
  bottom: 0px;
  left: 0px;
  right: 0px;
  height: 10px;
  background-image: linear-gradient(to bottom, var(--tw-gradient-stops));
  --tw-gradient-from: rgb(255 255 255 / 0) var(--tw-gradient-from-position);
  --tw-gradient-stops: var(--tw-gradient-from), rgb(255 255 255 / 0.4) var(--tw-gradient-via-position), var(--tw-gradient-to);
  --tw-gradient-to: rgb(255 255 255 / 0.9) var(--tw-gradient-to-position);
}

:where(.welcome-screen-row):is(.welcome-screen-row) {
  margin-top: 0.75rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

:where(.welcome-screen-button):is(.welcome-screen-button) {
  border-radius: 9999px;
  border-width: 1px;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.welcome-screen-button-2):is(.welcome-screen-button-2) {
  --tw-border-opacity: 1;
  border-color: rgb(191 219 254 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(219 234 254 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-button-3):is(.welcome-screen-button-3) {
  border-color: transparent;
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(107 114 128 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-button-3):is(.welcome-screen-button-3):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(238 238 238 / var(--tw-bg-opacity, 1));
}

:where(.welcome-screen-button-4):is(.welcome-screen-button-4) {
  cursor: not-allowed;
  opacity: 0.6;
}

:where(.welcome-screen-marker):is(.welcome-screen-marker) {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.welcome-screen-brain):is(.welcome-screen-brain) {
  --tw-text-opacity: 1;
  color: rgb(59 130 246 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-marker-2):is(.welcome-screen-marker-2) {
  height: 0.5rem;
  width: 0.5rem;
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  border-radius: 9999px;
  --tw-bg-opacity: 1;
  background-color: rgb(59 130 246 / var(--tw-bg-opacity, 1));
}

:where(.welcome-screen-button-5):is(.welcome-screen-button-5) {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  padding: 0.625rem;
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 200ms;
}

:where(.welcome-screen-button-6):is(.welcome-screen-button-6) {
  --tw-bg-opacity: 1;
  background-color: rgb(254 226 226 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(239 68 68 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-button-6):is(.welcome-screen-button-6):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(254 202 202 / var(--tw-bg-opacity, 1));
}

:where(.welcome-screen-button-7):is(.welcome-screen-button-7) {
  --tw-bg-opacity: 1;
  background-color: rgb(59 130 246 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(255 255 255 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-button-7):is(.welcome-screen-button-7):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(37 99 235 / var(--tw-bg-opacity, 1));
}

:where(.welcome-screen-button-8):is(.welcome-screen-button-8) {
  cursor: not-allowed;
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(204 204 204 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-square):is(.welcome-screen-square) {
  height: 1rem;
  width: 1rem;
}

:where(.welcome-screen-text-2):is(.welcome-screen-text-2) {
  margin-top: 0.75rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-marker-3):is(.welcome-screen-marker-3) {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
}

:where(.welcome-screen-text-3):is(.welcome-screen-text-3) {
  margin-top: 0.75rem;
  text-align: center;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-kbd):is(.welcome-screen-kbd) {
  border-radius: 0.25rem;
  background-color: rgb(255 255 255 / 0.8);
  padding-left: 0.375rem;
  padding-right: 0.375rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  --tw-text-opacity: 1;
  color: rgb(107 114 128 / var(--tw-text-opacity, 1));
  --tw-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  --tw-shadow-colored: 0 1px 2px 0 var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.welcome-screen-marker-4):is(.welcome-screen-marker-4) {
  padding-left: 0.375rem;
  padding-right: 0.375rem;
}

:where(.welcome-screen-marker-5):is(.welcome-screen-marker-5) {
  margin-left: 0.5rem;
  animation: pulse-soft 1.4s ease-in-out infinite;
}

:where(.welcome-screen-row-2):is(.welcome-screen-row-2) {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
  text-transform: uppercase;
  letter-spacing: 0.24em;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-marker-6):is(.welcome-screen-marker-6) {
  height: 1px;
  width: 2rem;
  --tw-bg-opacity: 1;
  background-color: rgb(229 231 235 / var(--tw-bg-opacity, 1));
}

:where(.welcome-screen-grid):is(.welcome-screen-grid) {
  margin-top: 1.25rem;
  display: grid;
  gap: 0.75rem;
}

:where(.welcome-screen-button-9):is(.welcome-screen-button-9) {
  border-radius: 1rem;
  border-width: 1px;
  border-color: rgb(255 255 255 / 0.7);
  background-color: rgb(255 255 255 / 0.7);
  padding: 1rem;
  text-align: left;
  --tw-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  --tw-shadow-colored: 0 1px 2px 0 var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 200ms;
}

:where(.welcome-screen-button-9):is(.welcome-screen-button-9):hover {
  --tw-translate-y: -0.125rem;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
  --tw-border-opacity: 1;
  border-color: rgb(191 219 254 / var(--tw-border-opacity, 1));
  --tw-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
  --tw-shadow-colored: 0 4px 6px -1px var(--tw-shadow-color), 0 2px 4px -2px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.welcome-screen-row-3):is(.welcome-screen-row-3) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

:where(.welcome-screen-label-2):is(.welcome-screen-label-2) {
  display: flex;
  height: 2.5rem;
  width: 2.5rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  --tw-bg-opacity: 1;
  background-color: rgb(239 246 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-text-4):is(.welcome-screen-text-4) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(31 41 55 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-text-5):is(.welcome-screen-text-5) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(107 114 128 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-row-4):is(.welcome-screen-row-4) {
  margin-top: 0.75rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.welcome-screen-marker-7):is(.welcome-screen-marker-7) {
  min-width: 0px;
  flex: 1 1 0%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:where(.welcome-screen-arrow-up-right):is(.welcome-screen-arrow-up-right) {
  height: 0.875rem;
  width: 0.875rem;
  --tw-text-opacity: 1;
  color: rgb(203 213 245 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

.group:hover :where(.welcome-screen-arrow-up-right):is(.welcome-screen-arrow-up-right) {
  --tw-text-opacity: 1;
  color: rgb(59 130 246 / var(--tw-text-opacity, 1));
}

@media (min-width: 640px) {
  :where(.welcome-screen-content):is(.welcome-screen-content) {
    padding-left: 1.5rem;
    padding-right: 1.5rem;
  }
}

@media (min-width: 640px) {
  :where(.welcome-screen-heading):is(.welcome-screen-heading) {
    font-size: 3rem;
    line-height: 1;
  }
}

@media (min-width: 640px) {
  :where(.welcome-screen-text):is(.welcome-screen-text) {
    font-size: 1.125rem;
    line-height: 1.75rem;
  }
}

@media (min-width: 640px) {
  :where(.welcome-screen-textarea):is(.welcome-screen-textarea) {
    font-size: 1rem;
    line-height: 1.5rem;
  }
}

@media (min-width: 640px) {
  :where(.welcome-screen-grid):is(.welcome-screen-grid) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 768px) {
  :where(.welcome-screen-heading):is(.welcome-screen-heading) {
    font-size: 3.75rem;
    line-height: 1;
  }
}

@media (min-width: 1024px) {
  :where(.welcome-screen-grid):is(.welcome-screen-grid) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@keyframes float {
    0%, 100% {
        transform: translateY(0)
    }
    50% {
        transform: translateY(-6px)
    }
}

@keyframes fade-up {
    0% {
        opacity: 0;
        transform: translateY(10px)
    }
    100% {
        opacity: 1;
        transform: translateY(0)
    }
}

@keyframes pulse {
    50% {
        opacity: .5
    }
}

@keyframes pulse-soft {
    0%, 100% {
        opacity: 1
    }
    50% {
        opacity: 0.5
    }
}
</style>
