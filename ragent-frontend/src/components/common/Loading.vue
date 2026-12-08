<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next'
import { cn } from '@/lib/utils'
interface LoadingProps {
  label?: string
  className?: string
}
const componentProps = defineProps<LoadingProps>()
</script>

<template>
  <div :class="cn('loading-row', componentProps.className)">
    <Loader2 class="loading-loader2" />
    <span class="loading-label">{{
      componentProps.label === undefined ? '加载中...' : componentProps.label
    }}</span>
  </div>
</template>

<style scoped>
:where(.loading-row):is(.loading-row) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.loading-loader2):is(.loading-loader2) {
  height: 1rem;
  width: 1rem;
  animation: spin 1s linear infinite;
}

:where(.loading-label):is(.loading-label) {
  font-size: 0.875rem;
  line-height: 1.25rem;
}

@keyframes spin {
    to {
        transform: rotate(360deg)
    }
}
</style>
