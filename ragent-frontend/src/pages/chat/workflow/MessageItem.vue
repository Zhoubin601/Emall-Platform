<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Brain, ChevronDown } from 'lucide-vue-next'
import FeedbackButtons from './FeedbackButtons.vue'
import MarkdownRenderer from '@/components/markdown/MarkdownRenderer.vue'
import RecommendedQuestions from './RecommendedQuestions.vue'
import RecommendedQuestionsButton from './RecommendedQuestionsButton.vue'
import SourceIcon from '@/components/markdown/SourceIcon.vue'
import { useChatStore } from '@/stores/chatStore'
import ThinkingIndicator from './ThinkingIndicator.vue'
import { cn } from '@/lib/utils'
import type { Message } from '@/types'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ message: Message }>()
const isUser = computed(() => props.message.role === 'user')
const showFeedback = computed(
  () =>
    props.message.role === 'assistant' &&
    props.message.status !== 'streaming' &&
    Boolean(props.message.id) &&
    !props.message.id.startsWith('assistant-')
)
const isThinking = computed(() => Boolean(props.message.isThinking))
const hasSources = computed(
  () =>
    props.message.role === 'assistant' &&
    props.message.status !== 'streaming' &&
    (props.message.sources?.length ?? 0) > 0
)
// 完成且落库的回复可以触发推荐追问。
const canRecommend = computed(
  () => showFeedback.value && (props.message.messageStatus ?? 'NORMAL') === 'NORMAL'
)
const thinkingExpanded = shallowRef(false)
const hasThinking = computed(() => Boolean(props.message.thinking?.trim().length))
const hasContent = computed(() => props.message.content.trim().length > 0)
const isWaiting = computed(
  () => props.message.status === 'streaming' && !isThinking.value && !hasContent.value
)
const thinkingDuration = computed(() =>
  props.message.thinkingDuration ? `${props.message.thinkingDuration}秒` : ''
)

const chat = useChatStore()
const sourcePanelActive = computed(() => chat.openedSourceMessageId === props.message.id)
const sourcePreview = computed(() => props.message.sources?.slice(0, 3) ?? [])
</script>

<template>
  <div v-if="isUser" class="message-item-section">
    <div class="user-message">
      <p class="message-item-text">{{ message.content }}</p>
    </div>
  </div>
  <div v-else class="group message-item-section">
    <div class="message-item-stack">
      <ThinkingIndicator
        v-if="isThinking"
        :content="message.thinking"
        :duration="message.thinkingDuration"
      />
      <div
        v-if="!isThinking && hasThinking"
        class="message-item-content"
      >
        <button
          type="button"
          class="message-item-button"
          @click="thinkingExpanded = !thinkingExpanded"
        >
          <div class="message-item-row">
            <div class="message-item-section-2">
              <Brain class="message-item-brain" />
            </div>
            <span class="message-item-label">深度思考</span>
            <span
              v-if="thinkingDuration"
              class="message-item-label-2"
              >{{ thinkingDuration }}</span
            >
          </div>
          <ChevronDown
            :class="
              cn('message-item-chevron-down', thinkingExpanded && 'message-item-chevron-down-2')
            "
          />
        </button>
        <div v-if="thinkingExpanded" class="message-item-section-3">
          <div class="message-item-section-4">
            {{ message.thinking }}
          </div>
        </div>
      </div>
      <div class="message-item-stack-2">
        <div v-if="isWaiting" class="ai-wait" aria-label="思考中">
          <span class="ai-wait-dots" aria-hidden="true">
            <span class="ai-wait-dot" /><span class="ai-wait-dot" /><span class="ai-wait-dot" />
          </span>
        </div>
        <MarkdownRenderer
          v-if="hasContent"
          :content="message.content"
          :message-id="message.id"
          :sources="message.sources"
        />
        <p v-if="message.status === 'error'" class="message-item-text-2">生成已中断。</p>
        <div v-if="showFeedback || hasSources || canRecommend" class="message-item-row-2">
          <FeedbackButtons
            v-if="showFeedback"
            :message-id="message.id"
            :feedback="message.feedback ?? null"
            :content="message.content"
            always-visible
          />
      <button
        v-if="hasSources && message.sources"
        type="button"
        :class="
          cn(
            'message-item-button-2',
            sourcePanelActive
              ? 'message-item-button-3'
              : 'message-item-button-4'
          )
        "
        @click="chat.toggleSourcesPanel(message.id)"
      >
        <span class="message-item-marker">
          <span
            v-for="(source, index) in sourcePreview"
            :key="`${source.docId}-${index}`"
            :class="
              cn(
                'message-item-marker-2',
                index > 0 && 'message-item-marker-3'
              )
            "
            ><SourceIcon :source="source" class-name="message-item-source-icon"
          /></span> </span
        >{{ message.sources.length }} 篇来源
      </button>
          <RecommendedQuestionsButton v-if="canRecommend" :message="message" />
        </div>
        <RecommendedQuestions v-if="canRecommend" :message="message" />
      </div>
    </div>
  </div>
</template>

<style scoped>
:where(.message-item-section):is(.message-item-section) {
  display: flex;
}

:where(.message-item-text):is(.message-item-text) {
  white-space: pre-wrap;
  overflow-wrap: break-word;
}

:where(.message-item-stack):is(.message-item-stack) {
  min-width: 0px;
  flex: 1 1 0%;
}

:where(.message-item-stack):is(.message-item-stack) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:where(.message-item-content):is(.message-item-content) {
  overflow: hidden;
  border-radius: 0.5rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(191 219 254 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(219 234 254 / var(--tw-bg-opacity, 1));
}

:where(.message-item-button):is(.message-item-button) {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.5rem;
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
  text-align: left;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.message-item-button):is(.message-item-button):hover {
  background-color: rgb(191 219 254 / 0.3);
}

:where(.message-item-row):is(.message-item-row) {
  display: flex;
  flex: 1 1 0%;
  align-items: center;
  gap: 0.5rem;
}

:where(.message-item-section-2):is(.message-item-section-2) {
  display: flex;
  height: 1.75rem;
  width: 1.75rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.5rem;
  --tw-bg-opacity: 1;
  background-color: rgb(191 219 254 / var(--tw-bg-opacity, 1));
}

:where(.message-item-brain):is(.message-item-brain) {
  height: 1rem;
  width: 1rem;
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.message-item-label):is(.message-item-label) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.message-item-label-2):is(.message-item-label-2) {
  border-radius: 9999px;
  --tw-bg-opacity: 1;
  background-color: rgb(191 219 254 / var(--tw-bg-opacity, 1));
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.message-item-chevron-down):is(.message-item-chevron-down) {
  height: 1rem;
  width: 1rem;
  --tw-text-opacity: 1;
  color: rgb(59 130 246 / var(--tw-text-opacity, 1));
  transition-property: transform;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.message-item-chevron-down-2):is(.message-item-chevron-down-2) {
  --tw-rotate: 180deg;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:where(.message-item-section-3):is(.message-item-section-3) {
  border-top-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(191 219 254 / var(--tw-border-opacity, 1));
  padding-left: 1rem;
  padding-right: 1rem;
  padding-bottom: 1rem;
}

:where(.message-item-section-4):is(.message-item-section-4) {
  margin-top: 0.75rem;
  white-space: pre-wrap;
  font-size: 0.875rem;
  line-height: 1.625;
  --tw-text-opacity: 1;
  color: rgb(30 64 175 / var(--tw-text-opacity, 1));
}

:where(.message-item-stack-2):is(.message-item-stack-2) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:where(.message-item-text-2):is(.message-item-text-2) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(244 63 94 / var(--tw-text-opacity, 1));
}

:where(.message-item-row-2):is(.message-item-row-2) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.message-item-button-2):is(.message-item-button-2) {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  border-radius: 9999px;
  padding-top: 0.25rem;
  padding-bottom: 0.25rem;
  padding-left: 0.375rem;
  padding-right: 0.625rem;
  font-size: 0.75rem;
  line-height: 1rem;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.message-item-button-3):is(.message-item-button-3) {
  --tw-bg-opacity: 1;
  background-color: rgb(240 240 241 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
}

:where(.message-item-button-4):is(.message-item-button-4) {
  --tw-text-opacity: 1;
  color: rgb(102 102 102 / var(--tw-text-opacity, 1));
}

:where(.message-item-button-4):is(.message-item-button-4):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(240 240 241 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
}

:where(.message-item-marker):is(.message-item-marker) {
  display: flex;
  align-items: center;
}

:where(.message-item-marker-2):is(.message-item-marker-2) {
  display: flex;
  height: 1.25rem;
  width: 1.25rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.375rem;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-opacity: 1;
  --tw-ring-color: rgb(234 234 234 / var(--tw-ring-opacity, 1));
}

:where(.message-item-marker-3):is(.message-item-marker-3) {
  margin-left: -0.375rem;
}

:where(.message-item-source-icon):is(.message-item-source-icon) {
  height: 0.75rem;
  width: 0.75rem;
}
</style>
