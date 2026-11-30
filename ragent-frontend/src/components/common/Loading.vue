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
  <div :class="cn('flex items-center gap-2 text-muted-foreground', componentProps.className)">
    <Loader2 class="h-4 w-4 animate-spin" />
    <span class="text-sm">{{
      componentProps.label === undefined ? '加载中...' : componentProps.label
    }}</span>
  </div>
</template>
