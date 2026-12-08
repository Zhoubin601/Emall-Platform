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
    :class="agent ? undefined : 'markdown-image-img'"
    @error="failed = true"
  />
  <span
    v-else-if="agent"
    class="markdown-image-label"
  >
    <ImageIcon class="markdown-image-image-icon" :stroke-width="1.5" />
    <span>图片加载失败</span>
  </span>
  <div v-else class="markdown-image-row">
    <ImageIcon class="markdown-image-image-icon" />
    <span>图片加载失败</span>
  </div>
</template>

<style scoped>
:where(.markdown-image-img):is(.markdown-image-img) {
  margin-top: 0.75rem;
  margin-bottom: 0.75rem;
  max-width: 100%;
  border-radius: 0.5rem;
}

:where(.markdown-image-label):is(.markdown-image-label) {
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: var(--agent-t-sm);
  color: var(--agent-faint);
}

:where(.markdown-image-image-icon):is(.markdown-image-image-icon) {
  height: 1rem;
  width: 1rem;
}

:where(.markdown-image-row):is(.markdown-image-row) {
  margin-top: 0.75rem;
  margin-bottom: 0.75rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
}
</style>
