<script setup lang="ts">
import { watchEffectWithCleanup } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { X } from 'lucide-vue-next'
import { SourceIcon } from '@/components/chat/SourceIcon'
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
// 来源以 messages 为唯一数据源 按打开的消息 ID 派生 不再单独存一份副本
const sources = computed(
  () => messages.value.find((message) => message.id === openedSourceMessageId.value)?.sources ?? []
)

// 收起动画期间保留上一次内容 避免瞬间清空闪烁
// 收起动画期间保留上一次内容 避免瞬间清空闪烁
const lastSourcesRef = shallowRef(sources.value)
if (open.value && sources.value.length > 0) {
  lastSourcesRef.value = sources.value
}
const shownSources = computed(() => (open.value ? sources.value : lastSourcesRef.value))

// 面板打开时按 Esc 关闭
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
        'h-full shrink-0 overflow-hidden transition-[width] duration-300 ease-out',
        open ? 'w-[380px] border-l border-[#EFEFEF]' : 'w-0'
      )
    "
    :aria-hidden="!open"
  >
    <div class="flex h-full w-[380px] flex-col bg-white">
      <div class="flex items-center justify-between border-b border-[#F0F0F0] px-5 py-4">
        <span class="text-[15px] font-semibold text-[#1A1A1A]"
          >参考来源 ({{ shownSources.length }})</span
        >
        <button
          type="button"
          @click="closeSourcesPanel"
          class="rounded-full p-1.5 text-[#999999] transition-colors hover:bg-[#F5F5F5] hover:text-[#666666]"
          aria-label="关闭"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <div class="flex-1 overflow-y-auto px-3 py-3 sidebar-scroll">
        <ul class="space-y-1">
          <template v-for="(source, idx) in shownSources" :key="`${source.docId}-${idx}`"
            ><li>
              <button
                type="button"
                @click="() => openSource(source)"
                :title="source.docName || '查看来源'"
                class="w-full rounded-xl p-3 text-left transition-all hover:bg-white hover:shadow-[0_2px_12px_rgba(0,0,0,0.06)]"
              >
                <div class="flex items-start gap-2.5">
                  <span
                    class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#EDEDED] text-[11px] font-medium text-[#666666]"
                  >
                    {{ source.index ?? idx + 1 }}
                  </span>
                  <div class="min-w-0 flex-1">
                    <div class="truncate text-sm font-medium text-[#1A1A1A]">
                      {{ source.docName || '未命名文档' }}
                    </div>
                    <div class="mt-1 flex items-center gap-1.5 text-xs text-[#9AA0A6]">
                      <span class="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                        <SourceIcon :source="source" className="h-3.5 w-3.5" />
                      </span>
                      <span class="truncate">{{ sourceSite(source) }}</span>
                    </div>
                    <template v-if="source.excerpt"
                      ><p class="mt-2 line-clamp-3 text-xs leading-relaxed text-[#8A8F94]">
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
