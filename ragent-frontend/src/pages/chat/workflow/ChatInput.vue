<script setup lang="ts">
import { refSetter, watchEffectWithCleanup, resolveElement } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { Brain, Lightbulb, Send, Square } from 'lucide-vue-next'
import { Textarea } from '@/components/ui/textarea.vue'
import { cn } from '@/lib/utils'
import { useChatStore } from '@/stores/chatStore'
const value = shallowRef(''),
  setValue = refSetter(value)
const isFocused = shallowRef(false),
  setIsFocused = refSetter(isFocused)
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
watchEffectWithCleanup(
  () => {
    if (!_store.inputFocusKey) return
    focusInput()
  },
  () => [_store.inputFocusKey, focusInput]
)
</script>

<template>
  <div class="chat-input">
    <div
      :class="
        cn(
          'chat-input-panel',
          isFocused
            ? 'chat-input-panel-focused'
            : 'chat-input-panel-idle'
        )
      "
    >
      <div class="chat-input-field-wrap">
        <Textarea
          :ref="(element) => (textareaRef = resolveElement(element))"
          :value="value"
          @input="(event) => setValue((event.target as HTMLInputElement).value)"
          :placeholder="
            _store.deepThinkingEnabled ? '输入需要深度分析的问题...' : '输入你的问题...'
          "
          className="chat-input-composer-field"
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
          @keydown="
            (event) => {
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
          aria-label="聊天输入框"
        />
        <div
          class="chat-input-field-divider"
        />
      </div>
      <div class="chat-input-actions">
        <button
          type="button"
          @click="() => _store.setDeepThinkingEnabled(!_store.deepThinkingEnabled)"
          :disabled="_store.isStreaming"
          :aria-pressed="_store.deepThinkingEnabled"
          :class="
            cn(
              'chat-input-thinking-toggle',
              _store.deepThinkingEnabled
                ? 'chat-input-thinking-enabled'
                : 'chat-input-thinking-disabled',
              _store.isStreaming && 'chat-input-thinking-busy'
            )
          "
        >
          <span class="chat-input-thinking-label">
            <Brain :class="cn('chat-input-brain', _store.deepThinkingEnabled && 'chat-input-brain-2')" />
            深度思考
            <template v-if="_store.deepThinkingEnabled"
              ><span class="chat-input-thinking-indicator"
            /></template>
          </span>
        </button>
        <button
          type="button"
          @click="handleSubmit"
          :disabled="!hasContent && !_store.isStreaming"
          :aria-label="_store.isStreaming ? '停止生成' : '发送消息'"
          :class="
            cn(
              'chat-input-send',
              _store.isStreaming
                ? 'chat-input-send-stop'
                : hasContent
                  ? 'chat-input-send-ready'
                  : 'chat-input-send-idle'
            )
          "
        >
          <template v-if="_store.isStreaming"><Square class="chat-input-send-icon" /></template
          ><template v-else><Send class="chat-input-send-icon" /></template>
        </button>
      </div>
    </div>
    <template v-if="_store.deepThinkingEnabled"
      ><p class="chat-input-thinking-note">
        <span class="chat-input-thinking-note-content">
          <Lightbulb class="chat-input-brain" />
          深度思考模式已开启，AI将进行更深入的分析推理
        </span>
      </p></template
    >
    <p class="chat-input-shortcuts">
      <kbd class="chat-input-kbd">Enter</kbd>{{ " 发送" }}<span class="chat-input-marker-4">·</span>
      <kbd class="chat-input-kbd">Shift + Enter</kbd>{{ " 换行" }}<template v-if="_store.isStreaming"
        ><span class="chat-input-marker-5">生成中...</span></template
      >
    </p>
  </div>
</template>

<style scoped>
:where(.chat-input):is(.chat-input) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:where(.chat-input-panel):is(.chat-input-panel) {
  position: relative;
  display: flex;
  flex-direction: column;
  border-radius: 1rem;
  border-width: 1px;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 0.75rem;
  padding-bottom: 0.5rem;
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 200ms;
}

:where(.chat-input-panel-focused):is(.chat-input-panel-focused) {
  --tw-border-opacity: 1;
  border-color: rgb(212 212 212 / var(--tw-border-opacity, 1));
  --tw-shadow: 0 4px 12px rgba(0,0,0,0.06);
  --tw-shadow-colored: 0 4px 12px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.chat-input-panel-idle):is(.chat-input-panel-idle) {
  --tw-border-opacity: 1;
  border-color: rgb(229 229 229 / var(--tw-border-opacity, 1));
}

:where(.chat-input-panel-idle):is(.chat-input-panel-idle):hover {
  --tw-border-opacity: 1;
  border-color: rgb(212 212 212 / var(--tw-border-opacity, 1));
}

:where(.chat-input-field-wrap):is(.chat-input-field-wrap) {
  position: relative;
}

:where(.chat-input-composer-field):is(.chat-input-composer-field) {
  max-height: 10rem;
  min-height: 44px;
  width: 100%;
  resize: none;
  border-width: 0px;
  background-color: transparent;
  padding-left: 0.5rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  padding-right: 0.5rem;
  line-height: 1.5;
  font-size: 15px;
  --tw-text-opacity: 1;
  color: rgb(51 51 51 / var(--tw-text-opacity, 1));
  --tw-shadow: 0 0 #0000;
  --tw-shadow-colored: 0 0 #0000;
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.chat-input-composer-field):is(.chat-input-composer-field)::placeholder {
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
}

:where(.chat-input-composer-field):is(.chat-input-composer-field):focus-visible {
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
}

:where(.chat-input-field-divider):is(.chat-input-field-divider) {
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

:where(.chat-input-actions):is(.chat-input-actions) {
  position: relative;
  margin-top: 0.5rem;
  display: flex;
  align-items: center;
}

:where(.chat-input-thinking-toggle):is(.chat-input-thinking-toggle) {
  position: absolute;
  left: 0px;
  border-radius: 0.5rem;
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

:where(.chat-input-thinking-enabled):is(.chat-input-thinking-enabled) {
  --tw-border-opacity: 1;
  border-color: rgb(191 219 254 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(219 234 254 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.chat-input-thinking-disabled):is(.chat-input-thinking-disabled) {
  border-color: transparent;
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
}

:where(.chat-input-thinking-disabled):is(.chat-input-thinking-disabled):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(238 238 238 / var(--tw-bg-opacity, 1));
}

:where(.chat-input-thinking-busy):is(.chat-input-thinking-busy) {
  cursor: not-allowed;
  opacity: 0.6;
}

:where(.chat-input-thinking-label):is(.chat-input-thinking-label) {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.chat-input-brain):is(.chat-input-brain) {
  height: 0.875rem;
  width: 0.875rem;
}

:where(.chat-input-brain-2):is(.chat-input-brain-2) {
  --tw-text-opacity: 1;
  color: rgb(59 130 246 / var(--tw-text-opacity, 1));
}

:where(.chat-input-thinking-indicator):is(.chat-input-thinking-indicator) {
  height: 0.5rem;
  width: 0.5rem;
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  border-radius: 9999px;
  --tw-bg-opacity: 1;
  background-color: rgb(59 130 246 / var(--tw-bg-opacity, 1));
}

:where(.chat-input-send):is(.chat-input-send) {
  margin-left: auto;
  border-radius: 9999px;
  padding: 0.625rem;
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 200ms;
}

:where(.chat-input-send-stop):is(.chat-input-send-stop) {
  --tw-bg-opacity: 1;
  background-color: rgb(254 226 226 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(239 68 68 / var(--tw-text-opacity, 1));
}

:where(.chat-input-send-stop):is(.chat-input-send-stop):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(254 202 202 / var(--tw-bg-opacity, 1));
}

:where(.chat-input-send-ready):is(.chat-input-send-ready) {
  --tw-bg-opacity: 1;
  background-color: rgb(59 130 246 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(255 255 255 / var(--tw-text-opacity, 1));
}

:where(.chat-input-send-ready):is(.chat-input-send-ready):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(37 99 235 / var(--tw-bg-opacity, 1));
}

:where(.chat-input-send-idle):is(.chat-input-send-idle) {
  cursor: not-allowed;
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(204 204 204 / var(--tw-text-opacity, 1));
}

:where(.chat-input-send-icon):is(.chat-input-send-icon) {
  height: 1rem;
  width: 1rem;
}

:where(.chat-input-thinking-note):is(.chat-input-thinking-note) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.chat-input-thinking-note-content):is(.chat-input-thinking-note-content) {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
}

:where(.chat-input-shortcuts):is(.chat-input-shortcuts) {
  text-align: center;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
}

:where(.chat-input-kbd):is(.chat-input-kbd) {
  border-radius: 0.25rem;
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
  padding-left: 0.375rem;
  padding-right: 0.375rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  --tw-text-opacity: 1;
  color: rgb(102 102 102 / var(--tw-text-opacity, 1));
}

:where(.chat-input-marker-4):is(.chat-input-marker-4) {
  padding-left: 0.375rem;
  padding-right: 0.375rem;
}

:where(.chat-input-marker-5):is(.chat-input-marker-5) {
  margin-left: 0.5rem;
  animation: pulse-soft 1.4s ease-in-out infinite;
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
