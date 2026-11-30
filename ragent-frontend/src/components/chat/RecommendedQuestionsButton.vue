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
        'inline-flex items-center gap-1.5 rounded-full py-1 pl-2.5 pr-2 text-xs transition-colors',
        open
          ? 'bg-[#EAF1FF] text-[#2563EB]'
          : 'text-[#666666] hover:bg-[#F0F0F1] hover:text-[#1A1A1A]',
        spinning && 'cursor-wait opacity-80'
      )
    "
  >
    <template v-if="spinning"><Loader2 class="h-3.5 w-3.5 animate-spin" /></template
    ><template v-else><Sparkles :class="cn('h-3.5 w-3.5', open && 'text-[#3B82F6]')" /></template>
    推荐问题
    <ChevronDown
      :class="cn('h-3 w-3 transition-transform', open && 'rotate-180')"
      aria-hidden="true"
    />
  </button>
</template>
