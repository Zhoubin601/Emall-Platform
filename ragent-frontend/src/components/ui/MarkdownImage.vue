<script setup lang="ts">
import { ref, watch } from 'vue'
import { ImageIcon } from 'lucide-vue-next'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ src?: string; agent?: boolean }>()
const failed = ref(false)
watch(
  () => props.src,
  () => {
    failed.value = false
  }
)
</script>

<template>
  <img
    v-if="!failed"
    v-bind="$attrs"
    :src="src"
    alt=""
    loading="lazy"
    :class="agent ? undefined : 'my-3 max-w-full rounded-lg'"
    @error="failed = true"
  />
  <span
    v-else-if="agent"
    class="my-2 flex items-center gap-2 text-[length:var(--agent-t-sm)] text-[color:var(--agent-faint)]"
  >
    <ImageIcon class="h-4 w-4" :stroke-width="1.5" />
    <span>图片加载失败</span>
  </span>
  <div v-else class="my-3 flex items-center gap-2 text-sm text-[#999999]">
    <ImageIcon class="h-4 w-4" />
    <span>图片加载失败</span>
  </div>
</template>
