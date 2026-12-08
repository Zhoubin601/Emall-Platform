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
        'avatar-appearance',
        componentProps.className
      )
    "
    ><template v-if="componentProps.src"
      ><AvatarPrimitive.Image
        :src="componentProps.src"
        :alt="componentProps.name"
        class="avatar-appearance-2" /></template
    ><AvatarPrimitive.Fallback class="avatar-appearance-3">{{
      fallback
    }}</AvatarPrimitive.Fallback></AvatarPrimitive.Root
  >
</template>

<style scoped>
:where(.avatar-appearance):is(.avatar-appearance) {
  display: inline-flex;
  height: 2.25rem;
  width: 2.25rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  border-width: 1px;
  border-color: hsl(var(--border));
  background-color: hsl(var(--muted));
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 600;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.avatar-appearance-2):is(.avatar-appearance-2) {
  height: 100%;
  width: 100%;
  border-radius: 9999px;
}

:where(.avatar-appearance-3):is(.avatar-appearance-3) {
  user-select: none;
}
</style>
