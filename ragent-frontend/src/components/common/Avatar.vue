<script setup lang="ts">
import { computed } from 'vue'
import * as AvatarPrimitive from '@/components/ui/primitives/avatar'
import { cn } from '@/lib/utils'
interface AvatarProps {
  name: string
  src?: string
  className?: string
}
const componentProps = defineProps<AvatarProps>()
const fallback = computed(() => {
  if (!componentProps.name) return '?'
  const parts = componentProps.name.trim().split(' ')
  const letters = parts.map((part) => part[0]).join('')
  return letters.slice(0, 2).toUpperCase()
})
</script>

<template>
  <AvatarPrimitive.Root
    :class="
      cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-muted text-xs font-semibold text-muted-foreground',
        componentProps.className
      )
    "
    ><template v-if="componentProps.src"
      ><AvatarPrimitive.Image
        :src="componentProps.src"
        :alt="componentProps.name"
        class="h-full w-full rounded-full" /></template
    ><AvatarPrimitive.Fallback class="select-none">{{
      fallback
    }}</AvatarPrimitive.Fallback></AvatarPrimitive.Root
  >
</template>
