<script setup lang="ts">
import { computed } from 'vue'
import { ChevronDown, Loader2, Sparkles } from 'lucide-vue-next'
import { cn } from '@/lib/utils'
import { useChatStore } from '@/stores/chatStore'
import type { Message } from '@/types'
interface RecommendedQuestionsButtonProps {
  message: Message
}
const componentProps = defineProps<RecommendedQuestionsButtonProps>()
const toggleRecommended = computed(() => ((state) => state.toggleRecommended)(useChatStore()))
const open = computed(() => Boolean(componentProps.message.recommendedOpen))
// 生成中转圈；手动触发即展开，loading 必然可见
// 生成中转圈；手动触发即展开，loading 必然可见
const spinning = computed(() => componentProps.message.recommendedState === 'loading')
</script>

<template>
  <button
    type="button"
    @click="() => toggleRecommended(componentProps.message.id)"
    :disabled="spinning"
    :aria-expanded="open"
    :class="
      cn(
        'recommended-questions-button-button',
        open
          ? 'recommended-questions-button-button-2'
          : 'recommended-questions-button-button-3',
        spinning && 'recommended-questions-button-button-4'
      )
    "
  >
    <template v-if="spinning"><Loader2 class="recommended-questions-button-loader2" /></template
    ><template v-else><Sparkles :class="cn('recommended-questions-button-sparkles', open && 'recommended-questions-button-sparkles-2')" /></template>
    推荐问题
    <ChevronDown
      :class="cn('recommended-questions-button-chevron-down', open && 'recommended-questions-button-chevron-down-2')"
      aria-hidden="true"
    />
  </button>
</template>

<style scoped>
:where(.recommended-questions-button-button):is(.recommended-questions-button-button) {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  border-radius: 9999px;
  padding-top: 0.25rem;
  padding-bottom: 0.25rem;
  padding-left: 0.625rem;
  padding-right: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.recommended-questions-button-button-2):is(.recommended-questions-button-button-2) {
  --tw-bg-opacity: 1;
  background-color: rgb(234 241 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.recommended-questions-button-button-3):is(.recommended-questions-button-button-3) {
  --tw-text-opacity: 1;
  color: rgb(102 102 102 / var(--tw-text-opacity, 1));
}

:where(.recommended-questions-button-button-3):is(.recommended-questions-button-button-3):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(240 240 241 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
}

:where(.recommended-questions-button-button-4):is(.recommended-questions-button-button-4) {
  cursor: wait;
  opacity: 0.8;
}

:where(.recommended-questions-button-loader2):is(.recommended-questions-button-loader2) {
  height: 0.875rem;
  width: 0.875rem;
  animation: spin 1s linear infinite;
}

:where(.recommended-questions-button-sparkles):is(.recommended-questions-button-sparkles) {
  height: 0.875rem;
  width: 0.875rem;
}

:where(.recommended-questions-button-sparkles-2):is(.recommended-questions-button-sparkles-2) {
  --tw-text-opacity: 1;
  color: rgb(59 130 246 / var(--tw-text-opacity, 1));
}

:where(.recommended-questions-button-chevron-down):is(.recommended-questions-button-chevron-down) {
  height: 0.75rem;
  width: 0.75rem;
  transition-property: transform;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.recommended-questions-button-chevron-down-2):is(.recommended-questions-button-chevron-down-2) {
  --tw-rotate: 180deg;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

@keyframes spin {
    to {
        transform: rotate(360deg)
    }
}
</style>
