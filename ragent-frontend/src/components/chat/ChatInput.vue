<script setup lang="ts">
import { refSetter, watchEffectWithCleanup, resolveElement } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { Brain, Lightbulb, Send, Square } from 'lucide-vue-next'
import { Textarea } from '@/components/ui/textarea'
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
  <div class="space-y-4">
    <div
      :class="
        cn(
          'relative flex flex-col rounded-2xl border bg-white px-4 pt-3 pb-2 transition-all duration-200',
          isFocused
            ? 'border-[#D4D4D4] shadow-[0_4px_12px_rgba(0,0,0,0.06)]'
            : 'border-[#E5E5E5] hover:border-[#D4D4D4]'
        )
      "
    >
      <div class="relative">
        <Textarea
          :ref="(element) => (textareaRef = resolveElement(element))"
          :value="value"
          @input="(event) => setValue((event.target as HTMLInputElement).value)"
          :placeholder="
            _store.deepThinkingEnabled ? '输入需要深度分析的问题...' : '输入你的问题...'
          "
          className="max-h-40 min-h-[44px] w-full resize-none border-0 bg-transparent px-2 pt-2 pb-2 pr-2 text-[15px] text-[#333333] shadow-none placeholder:text-[#999999] focus-visible:ring-0"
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
          class="pointer-events-none absolute bottom-0 left-0 right-0 h-[10px] bg-gradient-to-b from-white/0 via-white/40 to-white/90"
        />
      </div>
      <div class="relative mt-2 flex items-center">
        <button
          type="button"
          @click="() => _store.setDeepThinkingEnabled(!_store.deepThinkingEnabled)"
          :disabled="_store.isStreaming"
          :aria-pressed="_store.deepThinkingEnabled"
          :class="
            cn(
              'absolute left-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all',
              _store.deepThinkingEnabled
                ? 'border-[#BFDBFE] bg-[#DBEAFE] text-[#2563EB]'
                : 'border-transparent bg-[#F5F5F5] text-[#999999] hover:bg-[#EEEEEE]',
              _store.isStreaming && 'cursor-not-allowed opacity-60'
            )
          "
        >
          <span class="inline-flex items-center gap-2">
            <Brain :class="cn('h-3.5 w-3.5', _store.deepThinkingEnabled && 'text-[#3B82F6]')" />
            深度思考
            <template v-if="_store.deepThinkingEnabled"
              ><span class="h-2 w-2 rounded-full bg-[#3B82F6] animate-pulse"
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
              'ml-auto rounded-full p-2.5 transition-all duration-200',
              _store.isStreaming
                ? 'bg-[#FEE2E2] text-[#EF4444] hover:bg-[#FECACA]'
                : hasContent
                  ? 'bg-[#3B82F6] text-white hover:bg-[#2563EB]'
                  : 'cursor-not-allowed bg-[#F5F5F5] text-[#CCCCCC]'
            )
          "
        >
          <template v-if="_store.isStreaming"><Square class="h-4 w-4" /></template
          ><template v-else><Send class="h-4 w-4" /></template>
        </button>
      </div>
    </div>
    <template v-if="_store.deepThinkingEnabled"
      ><p class="text-xs text-[#2563EB]">
        <span class="inline-flex items-center gap-1.5">
          <Lightbulb class="h-3.5 w-3.5" />
          深度思考模式已开启，AI将进行更深入的分析推理
        </span>
      </p></template
    >
    <p class="text-center text-xs text-[#999999]">
      <kbd class="rounded bg-[#F5F5F5] px-1.5 py-0.5 text-[#666666]">Enter</kbd>{{ " 发送" }}<span class="px-1.5">·</span>
      <kbd class="rounded bg-[#F5F5F5] px-1.5 py-0.5 text-[#666666]">Shift + Enter</kbd>{{ " 换行" }}<template v-if="_store.isStreaming"
        ><span class="ml-2 animate-pulse-soft">生成中...</span></template
      >
    </p>
  </div>
</template>
