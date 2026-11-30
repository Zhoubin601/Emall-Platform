<script setup lang="ts">
import { Brain, Loader2 } from 'lucide-vue-next'
interface ThinkingIndicatorProps {
  content?: string
  duration?: number
}
const componentProps = defineProps<ThinkingIndicatorProps>()
</script>

<template>
  <div class="rounded-lg border border-[#BFDBFE] bg-[#DBEAFE] p-4">
    <div class="flex items-center gap-2 text-[#2563EB]">
      <Loader2 class="h-4 w-4 animate-spin" />
      <span class="text-sm font-medium">正在深度思考...</span>
      <template v-if="componentProps.duration"
        ><span class="text-xs text-[#2563EB] bg-[#BFDBFE] px-2 py-0.5 rounded-full">
          {{ componentProps.duration }}秒
        </span></template
      >
    </div>
    <div class="mt-3 flex items-start gap-2 text-sm text-[#1E40AF]">
      <Brain class="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
      <p class="whitespace-pre-wrap leading-relaxed">
        {{ componentProps.content || '' }}
        <span class="ml-1 inline-block h-4 w-1.5 animate-pulse bg-[#3B82F6] align-middle" />
      </p>
    </div>
  </div>
</template>
