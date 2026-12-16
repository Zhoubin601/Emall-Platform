<script setup lang="ts">
import { watchEffectWithCleanup } from '@/composables/component'
import { computed, shallowRef, watch } from 'vue'
import { X } from 'lucide-vue-next'
import SourceIcon from '@/components/markdown/SourceIcon.vue'
import { cn } from '@/lib/utils'
import { openSource, sourceSite } from '@/lib/source'
import { useChatStore } from '@/stores/chatStore'

/**
 * 参考来源面板：作为 flex 兄弟项从右侧推挤入场（非模态 不压暗主页）
 * 打开状态由 chatStore.openedSourceMessageId 驱动 关闭时保留内容随宽度收起
 */
const openedSourceMessageId = computed(() =>
  ((state) => state.openedSourceMessageId)(useChatStore())
)
const messages = computed(() => ((state) => state.messages)(useChatStore()))
const closeSourcesPanel = computed(() => ((state) => state.closeSourcesPanel)(useChatStore()))
const open = computed(() => openedSourceMessageId.value != null)
// 来源以 messages 为唯一数据源 按打开的消息 ID 派生 不再单独存一份副本
const sources = computed(
  () => messages.value.find((message) => message.id === openedSourceMessageId.value)?.sources ?? []
)

// 收起动画期间保留上一次内容 避免瞬间清空闪烁
const lastSourcesRef = shallowRef(sources.value)
watch(sources, (currentSources) => {
  if (currentSources.length > 0) lastSourcesRef.value = currentSources
}, { flush: 'sync' })
const shownSources = computed(() => (open.value ? sources.value : lastSourcesRef.value))

// 面板打开时按 Esc 关闭
watchEffectWithCleanup(
  () => {
    if (!open.value) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeSourcesPanel.value()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  },
  () => [open.value, closeSourcesPanel.value]
)
</script>

<template>
  <aside
    :class="
      cn(
        'sources-panel-aside',
        open ? 'sources-panel-aside-2' : 'sources-panel-aside-3'
      )
    "
    :aria-hidden="!open"
  >
    <div class="sources-panel-stack">
      <div class="sources-panel-section">
        <span class="sources-panel-label"
          >参考来源 ({{ shownSources.length }})</span
        >
        <button
          type="button"
          @click="closeSourcesPanel"
          class="sources-panel-button"
          aria-label="关闭"
        >
          <X class="sources-panel-x" />
        </button>
      </div>

      <div class="sidebar-scroll sources-panel-content">
        <ul class="sources-panel-ul">
          <template v-for="(source, idx) in shownSources" :key="`${source.docId}-${idx}`"
            ><li>
              <button
                type="button"
                @click="() => openSource(source)"
                :title="source.docName || '查看来源'"
                class="sources-panel-button-2"
              >
                <div class="sources-panel-row">
                  <span
                    class="sources-panel-label-2"
                  >
                    {{ source.index ?? idx + 1 }}
                  </span>
                  <div class="sources-panel-section-2">
                    <div class="sources-panel-section-3">
                      {{ source.docName || '未命名文档' }}
                    </div>
                    <div class="sources-panel-row-2">
                      <span class="sources-panel-marker">
                        <SourceIcon :source="source" className="sources-panel-source-icon" />
                      </span>
                      <span class="sources-panel-marker-2">{{ sourceSite(source) }}</span>
                    </div>
                    <template v-if="source.excerpt"
                      ><p class="sources-panel-text">
                        {{ source.excerpt }}
                      </p></template
                    >
                  </div>
                </div>
              </button>
            </li></template
          >
        </ul>
      </div>
    </div>
  </aside>
</template>

<style scoped>
:where(.sources-panel-aside):is(.sources-panel-aside) {
  --sources-panel-width: min(380px, 70vw);
  height: 100%;
  flex-shrink: 0;
  overflow: hidden;
  transition-property: width;
  transition-duration: 300ms;
  transition-timing-function: cubic-bezier(0, 0, 0.2, 1);
}

:where(.sources-panel-aside-2):is(.sources-panel-aside-2) {
  width: var(--sources-panel-width);
  border-left-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(239 239 239 / var(--tw-border-opacity, 1));
}

:where(.sources-panel-aside-3):is(.sources-panel-aside-3) {
  width: 0px;
}

:where(.sources-panel-stack):is(.sources-panel-stack) {
  display: flex;
  height: 100%;
  width: var(--sources-panel-width);
  flex-direction: column;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
}

:where(.sources-panel-section):is(.sources-panel-section) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(240 240 240 / var(--tw-border-opacity, 1));
  padding-left: 1.25rem;
  padding-right: 1.25rem;
  padding-top: 1rem;
  padding-bottom: 1rem;
}

:where(.sources-panel-label):is(.sources-panel-label) {
  font-size: 15px;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
}

:where(.sources-panel-button):is(.sources-panel-button) {
  border-radius: 9999px;
  padding: 0.375rem;
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.sources-panel-button):is(.sources-panel-button):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(102 102 102 / var(--tw-text-opacity, 1));
}

:where(.sources-panel-x):is(.sources-panel-x) {
  height: 1rem;
  width: 1rem;
}

:where(.sources-panel-content):is(.sources-panel-content) {
  flex: 1 1 0%;
  overflow-y: auto;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
}

:where(.sources-panel-ul):is(.sources-panel-ul) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.25rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.25rem * var(--tw-space-y-reverse));
}

:where(.sources-panel-button-2):is(.sources-panel-button-2) {
  width: 100%;
  border-radius: 0.75rem;
  padding: 0.75rem;
  text-align: left;
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.sources-panel-button-2):is(.sources-panel-button-2):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  --tw-shadow: 0 2px 12px rgba(0,0,0,0.06);
  --tw-shadow-colored: 0 2px 12px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.sources-panel-row):is(.sources-panel-row) {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
}

:where(.sources-panel-label-2):is(.sources-panel-label-2) {
  margin-top: 0.125rem;
  display: flex;
  height: 1.25rem;
  width: 1.25rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 0.375rem;
  --tw-bg-opacity: 1;
  background-color: rgb(237 237 237 / var(--tw-bg-opacity, 1));
  font-size: 11px;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(102 102 102 / var(--tw-text-opacity, 1));
}

:where(.sources-panel-section-2):is(.sources-panel-section-2) {
  min-width: 0px;
  flex: 1 1 0%;
}

:where(.sources-panel-section-3):is(.sources-panel-section-3) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
}

:where(.sources-panel-row-2):is(.sources-panel-row-2) {
  margin-top: 0.25rem;
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(154 160 166 / var(--tw-text-opacity, 1));
}

:where(.sources-panel-marker):is(.sources-panel-marker) {
  display: flex;
  height: 0.875rem;
  width: 0.875rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
}

:where(.sources-panel-source-icon):is(.sources-panel-source-icon) {
  height: 0.875rem;
  width: 0.875rem;
}

:where(.sources-panel-marker-2):is(.sources-panel-marker-2) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:where(.sources-panel-text):is(.sources-panel-text) {
  margin-top: 0.5rem;
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  font-size: 0.75rem;
  line-height: 1.625;
  --tw-text-opacity: 1;
  color: rgb(138 143 148 / var(--tw-text-opacity, 1));
}
</style>
