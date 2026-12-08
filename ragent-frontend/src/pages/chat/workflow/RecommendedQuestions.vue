<script setup lang="ts">
defineOptions({
  name: 'RecommendedQuestions',
  inheritAttrs: false
})
import { computed } from 'vue'
import { ArrowUpRight, RotateCw, Sparkles } from 'lucide-vue-next'
import { cn } from '@/lib/utils'
import { useChatStore } from '@/stores/chatStore'
import type { Message } from '@/types'
interface RecommendedQuestionsProps {
  message: Message
}

/**
 * 追问推荐面板：内联渲染于助手消息操作行下方
 * 展开态由 message.recommendedOpen 驱动 数据/加载态挂在消息上 天然按消息隔离
 */
const componentProps = defineProps<RecommendedQuestionsProps>()
const sendMessage = computed(() => ((state) => state.sendMessage)(useChatStore()))
const isStreaming = computed(() => ((state) => state.isStreaming)(useChatStore()))
const loadRecommended = computed(() => ((state) => state.loadRecommended)(useChatStore()))
const open = computed(() => Boolean(componentProps.message.recommendedOpen))
const state = computed(() => componentProps.message.recommendedState)
const questions = computed(() => componentProps.message.recommended ?? [])
</script>

<template>
  <template v-if="!open"> </template>
  <template v-else>
    <div class="recommended-questions-content">
      <div class="recommended-questions-row">
        <Sparkles class="recommended-questions-sparkles" />
        <span class="recommended-questions-label">猜你想问</span>
      </div>
      <template v-if="state === 'loading'">
        <ul class="recommended-questions-ul" aria-label="推荐问题加载中">
          <li v-for="(width, idx) in [68, 52, 60]" :key="idx" class="recommended-questions-li">
            <div
              class="recommended-questions-section"
              :style="{ width: `${width}%` }"
            ></div>
          </li>
        </ul>
      </template>
      <template v-if="state === 'error'">
        <div class="recommended-questions-row-2">
          <span class="recommended-questions-label-2">推荐问题加载失败</span>
          <button
            type="button"
            @click="() => loadRecommended(componentProps.message.id)"
            class="recommended-questions-button"
          >
            <RotateCw class="recommended-questions-rotate-cw" />
            重试
          </button>
        </div>
      </template>
      <template v-if="state === 'ready' && questions.length === 0">
        <div class="recommended-questions-section-2">暂无推荐问题</div>
      </template>
      <template v-if="state === 'ready' && questions.length > 0">
        <ul class="recommended-questions-ul">
          <li
            v-for="(question, idx) in questions"
            :key="`${idx}-${question}`"
            class="recommended-questions-li-2"
            :style="{ animationDelay: `${idx * 45}ms` }"
          >
            <button
              type="button"
              :disabled="isStreaming"
              @click="
                () => {
                  if (isStreaming) return
                  void sendMessage(question)
                }
              "
              :title="question"
              :class="
                cn(
                  'group/rq recommended-questions-button-2',
                  isStreaming
                    ? 'recommended-questions-button-3'
                    : 'recommended-questions-button-4'
                )
              "
            >
              <span
                class="recommended-questions-label-3"
                >{{ question }}</span
              >
              <ArrowUpRight
                class="recommended-questions-arrow-up-right"
                aria-hidden="true"
              />
            </button>
          </li>
        </ul>
      </template>
    </div>
  </template>
</template>

<style scoped>
:where(.recommended-questions-content):is(.recommended-questions-content) {
  animation: fade-up 0.35s ease-out;
  overflow: hidden;
  border-radius: 1rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(239 239 239 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(250 250 250 / var(--tw-bg-opacity, 1));
  padding: 0.375rem;
}

:where(.recommended-questions-row):is(.recommended-questions-row) {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  padding-left: 0.625rem;
  padding-right: 0.625rem;
  padding-top: 0.375rem;
  padding-bottom: 0.25rem;
}

:where(.recommended-questions-sparkles):is(.recommended-questions-sparkles) {
  height: 0.875rem;
  width: 0.875rem;
  --tw-text-opacity: 1;
  color: rgb(59 130 246 / var(--tw-text-opacity, 1));
}

:where(.recommended-questions-label):is(.recommended-questions-label) {
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(102 102 102 / var(--tw-text-opacity, 1));
}

:where(.recommended-questions-ul):is(.recommended-questions-ul) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.125rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.125rem * var(--tw-space-y-reverse));
}

:where(.recommended-questions-li):is(.recommended-questions-li) {
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.625rem;
  padding-bottom: 0.625rem;
}

:where(.recommended-questions-section):is(.recommended-questions-section) {
  height: 0.875rem;
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  border-radius: 9999px;
  --tw-bg-opacity: 1;
  background-color: rgb(236 236 236 / var(--tw-bg-opacity, 1));
}

:where(.recommended-questions-row-2):is(.recommended-questions-row-2) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.625rem;
  padding-bottom: 0.625rem;
}

:where(.recommended-questions-label-2):is(.recommended-questions-label-2) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
}

:where(.recommended-questions-button):is(.recommended-questions-button) {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  border-radius: 0.375rem;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.25rem;
  padding-bottom: 0.25rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.recommended-questions-button):is(.recommended-questions-button):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(234 241 255 / var(--tw-bg-opacity, 1));
}

:where(.recommended-questions-rotate-cw):is(.recommended-questions-rotate-cw) {
  height: 0.75rem;
  width: 0.75rem;
}

:where(.recommended-questions-section-2):is(.recommended-questions-section-2) {
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.625rem;
  padding-bottom: 0.625rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
}

:where(.recommended-questions-li-2):is(.recommended-questions-li-2) {
  animation: fade-up 0.35s ease-out;
  animation-fill-mode: both;
}

:where(.recommended-questions-button-2):is(.recommended-questions-button-2) {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.625rem;
  border-radius: 0.75rem;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.625rem;
  padding-bottom: 0.625rem;
  text-align: left;
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.recommended-questions-button-3):is(.recommended-questions-button-3) {
  cursor: not-allowed;
  opacity: 0.5;
}

:where(.recommended-questions-button-4):is(.recommended-questions-button-4):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  --tw-shadow: 0 2px 10px rgba(0,0,0,0.05);
  --tw-shadow-colored: 0 2px 10px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.recommended-questions-label-3):is(.recommended-questions-label-3) {
  flex: 1 1 0%;
  font-size: 0.875rem;
  line-height: 1.625;
  --tw-text-opacity: 1;
  color: rgb(74 74 74 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

.group\/rq:hover :where(.recommended-questions-label-3):is(.recommended-questions-label-3) {
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
}

:where(.recommended-questions-arrow-up-right):is(.recommended-questions-arrow-up-right) {
  height: 1rem;
  width: 1rem;
  flex-shrink: 0;
  --tw-translate-x: -0.25rem;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
  --tw-text-opacity: 1;
  color: rgb(196 196 196 / var(--tw-text-opacity, 1));
  opacity: 0;
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

.group\/rq:hover :where(.recommended-questions-arrow-up-right):is(.recommended-questions-arrow-up-right) {
  --tw-translate-x: 0px;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
  --tw-text-opacity: 1;
  color: rgb(59 130 246 / var(--tw-text-opacity, 1));
  opacity: 1;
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
</style>
