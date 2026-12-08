<script setup lang="ts">
import { watchEffectWithCleanup } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { useAgentChatStore } from '@/stores/agentChatStore'
interface AgentRawLogProps {
  onClose: () => void
}

// 原始帧抽屉：照单全收本次连接的每一条 SSE 帧 供深度核对
function renderData(data: unknown): string {
  if (typeof data === 'string') return data
  try {
    return JSON.stringify(data, null, 2)
  } catch {
    return String(data)
  }
}
const componentProps = defineProps<AgentRawLogProps>()
const frames = computed(() => ((state) => state.frames)(useAgentChatStore()))
const bodyRef = shallowRef<HTMLDivElement | null>(null)
const stickRef = shallowRef(true)

// 贴着底就跟随最新帧 往上翻查历史时不打扰
// 贴着底就跟随最新帧 往上翻查历史时不打扰

const onScroll = () => {
  const el = bodyRef.value
  if (!el) return
  stickRef.value = el.scrollHeight - el.scrollTop - el.clientHeight < 48
}
watchEffectWithCleanup(
  () => {
    const el = bodyRef.value
    if (el && stickRef.value) {
      el.scrollTop = el.scrollHeight
    }
  },
  () => [frames.value.length]
)
</script>

<template>
  <div class="agent-rawlog">
    <div class="agent-rawlog-head">
      <span class="agent-rawlog-title">原始帧 · {{ frames.length }}</span>
      <button
        type="button"
        class="agent-rawlog-close"
        @click="componentProps.onClose"
        aria-label="关闭"
      >
        ✕
      </button>
    </div>
    <div class="agent-rawlog-body" ref="bodyRef" @scroll="onScroll">
      <template v-if="frames.length === 0"
        ><div class="agent-rawlog-empty">还没有帧，发一条消息看看。</div></template
      ><template v-else
        ><template v-for="frame in frames" :key="frame.id"
          ><div class="agent-frame">
            <div class="agent-frame-head">
              <span class="agent-frame-ts">{{ frame.ts }}</span>
              <span class="agent-frame-name">{{ frame.name }}</span>
            </div>
            <pre class="agent-frame-pre">{{ renderData(frame.data) }}</pre>
          </div></template
        ></template
      >
    </div>
  </div>
</template>
