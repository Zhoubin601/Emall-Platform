<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowUp, Loader2, Square } from 'lucide-vue-next'
import { awaitingConfirm, useAgentChatStore } from '@/stores/agentChatStore'

const chat = useAgentChatStore()
const message = ref('')
const textarea = ref<HTMLTextAreaElement>()
const composing = ref(false)
const awaiting = computed(() => awaitingConfirm(chat.messages))

function focusInput() {
  textarea.value?.focus({ preventScroll: true })
}

async function send() {
  if (!message.value.trim() || chat.isStreaming || awaiting.value) return
  const content = message.value
  message.value = ''
  focusInput()
  await chat.sendMessage(content)
  focusInput()
}

function onKeydown(event: KeyboardEvent) {
  if (
    event.key !== 'Enter' ||
    event.shiftKey ||
    event.isComposing ||
    composing.value ||
    event.keyCode === 229
  )
    return
  event.preventDefault()
  void send()
}

function stop() {
  chat.cancelGeneration()
  focusInput()
}

watch(
  message,
  () => {
    const input = textarea.value
    if (!input) return
    input.style.height = 'auto'
    input.style.height = Math.min(input.scrollHeight, 160) + 'px'
  },
  { flush: 'post' }
)

watch(
  () => chat.inputFocusKey,
  (key) => {
    if (key) focusInput()
  },
  { flush: 'post' }
)
watch(
  () => chat.draft,
  (draft) => {
    if (!draft) return
    message.value = draft.text
    focusInput()
  },
  { flush: 'post' }
)
</script>

<template>
  <div class="agent-composer">
    <div class="agent-composer-box">
      <textarea
        ref="textarea"
        v-model="message"
        class="agent-composer-input"
        rows="1"
        aria-label="消息"
        :placeholder="awaiting ? '请先在上方确认或取消该操作' : '给 RagentAI 发送消息'"
        @keydown="onKeydown"
        @compositionstart="composing = true"
        @compositionend="composing = false"
      />
      <button
        v-if="chat.isStreaming"
        type="button"
        class="agent-composer-btn"
        data-stop="true"
        :data-stopping="chat.cancelRequested ? 'true' : undefined"
        :aria-label="chat.cancelRequested ? '正在停止' : '停止生成'"
        :aria-busy="chat.cancelRequested"
        :title="chat.cancelRequested ? '正在停止…' : '停止生成'"
        :disabled="chat.cancelRequested"
        @click="stop"
      >
        <Loader2 v-if="chat.cancelRequested" class="h-4 w-4 motion-safe:animate-spin" />
        <Square v-else class="h-3 w-3" fill="currentColor" :stroke-width="0" />
      </button>
      <button
        v-else
        type="button"
        class="agent-composer-btn"
        aria-label="发送"
        title="发送（Enter）"
        :disabled="!message.trim() || awaiting"
        @click="send"
      >
        <ArrowUp class="h-4 w-4" :stroke-width="2.5" />
      </button>
    </div>
    <p class="agent-composer-note" aria-live="polite">
      {{ chat.cancelRequested ? '正在停止并保存已生成内容…' : '内容由 AI 生成，请仔细甄别' }}
    </p>
  </div>
</template>
