<script setup lang="ts">
import { Brain, Loader2 } from 'lucide-vue-next'
interface ThinkingIndicatorProps {
  content?: string
  duration?: number
}
const componentProps = defineProps<ThinkingIndicatorProps>()
</script>

<template>
  <div class="thinking-indicator-section">
    <div class="thinking-indicator-row">
      <Loader2 class="thinking-indicator-loader2" />
      <span class="thinking-indicator-label">正在深度思考...</span>
      <template v-if="componentProps.duration"
        ><span class="thinking-indicator-label-2">
          {{ componentProps.duration }}秒
        </span></template
      >
    </div>
    <div class="thinking-indicator-row-2">
      <Brain class="thinking-indicator-brain" />
      <p class="thinking-indicator-text">
        {{ componentProps.content || '' }}
        <span class="thinking-indicator-marker" />
      </p>
    </div>
  </div>
</template>

<style scoped>
:where(.thinking-indicator-section):is(.thinking-indicator-section) {
  border-radius: 0.5rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(191 219 254 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(219 234 254 / var(--tw-bg-opacity, 1));
  padding: 1rem;
}

:where(.thinking-indicator-row):is(.thinking-indicator-row) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.thinking-indicator-loader2):is(.thinking-indicator-loader2) {
  height: 1rem;
  width: 1rem;
  animation: spin 1s linear infinite;
}

:where(.thinking-indicator-label):is(.thinking-indicator-label) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
}

:where(.thinking-indicator-label-2):is(.thinking-indicator-label-2) {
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

:where(.thinking-indicator-row-2):is(.thinking-indicator-row-2) {
  margin-top: 0.75rem;
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(30 64 175 / var(--tw-text-opacity, 1));
}

:where(.thinking-indicator-brain):is(.thinking-indicator-brain) {
  margin-top: 0.125rem;
  height: 1rem;
  width: 1rem;
  flex-shrink: 0;
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.thinking-indicator-text):is(.thinking-indicator-text) {
  white-space: pre-wrap;
  line-height: 1.625;
}

:where(.thinking-indicator-marker):is(.thinking-indicator-marker) {
  margin-left: 0.25rem;
  display: inline-block;
  height: 1rem;
  width: 0.375rem;
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  --tw-bg-opacity: 1;
  background-color: rgb(59 130 246 / var(--tw-bg-opacity, 1));
  vertical-align: middle;
}

@keyframes spin {
    to {
        transform: rotate(360deg)
    }
}

@keyframes pulse {
    50% {
        opacity: .5
    }
}
</style>
