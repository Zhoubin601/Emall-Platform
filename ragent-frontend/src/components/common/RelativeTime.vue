<script setup lang="ts">
import { computed } from 'vue'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip.vue'
import { cn } from '@/lib/utils'
import { formatRelativeTime, formatTooltipTime } from '@/utils/time'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  value?: string | null
  updatedBy?: string | null
  className?: string
}>()

const display = computed(() => {
  const time = formatRelativeTime(props.value)
  return props.updatedBy ? `${props.updatedBy} · ${time}` : time
})
</script>

<template>
  <span v-if="!value" class="relative-time-label">-</span>
  <TooltipProvider v-else :delay-duration="300">
    <Tooltip>
      <TooltipTrigger as-child>
        <span :class="cn('relative-time-label-2', className)">{{ display }}</span>
      </TooltipTrigger>
      <TooltipContent><p>{{ formatTooltipTime(value) }}</p></TooltipContent>
    </Tooltip>
  </TooltipProvider>
</template>

<style scoped>
:where(.relative-time-label):is(.relative-time-label) {
  color: hsl(var(--muted-foreground) / 0.35);
}

:where(.relative-time-label-2):is(.relative-time-label-2) {
  cursor: default;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}
</style>
