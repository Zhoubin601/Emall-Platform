<script setup lang="ts">
defineOptions({
  name: 'AgentMessageList',
  inheritAttrs: false
})
import { createVNode, defineComponent, computed, shallowRef } from 'vue'
import { mountEffect, watchEffectWithCleanup, resolveElement } from '@/composables/component'
import { VirtualList, type VirtualListHandle } from '../virtual-list'
import AgentTurnItem from './AgentTurn.vue'
import AgentWelcomeScreen from './AgentWelcomeScreen.vue'
import { cn } from '@/lib/utils'
import type { AgentMessage, AgentTurn } from '@/types/agent'
interface AgentMessageListProps {
  messages: AgentMessage[]
  isLoading: boolean
  isStreaming: boolean
  sessionKey?: string | null
}

// 用户消息开启新一轮 其后的助手消息全部配对入同一张 Turn 卡
// 一问对多答只出在确认续跑上：挂起那条与续答同属一次提问 拆两张卡会读成问了两次
function groupTurns(messages: AgentMessage[]): AgentTurn[] {
  const turns: AgentTurn[] = []
  for (const message of messages) {
    if (message.role === 'user') {
      turns.push({
        id: message.id,
        index: turns.length + 1,
        user: message,
        assistants: []
      })
    } else {
      const last = turns[turns.length - 1]
      if (last) {
        last.assistants.push(message)
      } else {
        turns.push({
          id: message.id,
          index: turns.length + 1,
          assistants: [message]
        })
      }
    }
  }
  return turns
}
const AgentMessageRows = defineComponent({
  name: 'AgentMessageRows',
  setup(_, { slots }) {
    return () =>
      createVNode(
        'div',
        {
          class: 'agent-stream-rows'
        },
        [slots.default?.()]
      )
  }
})
const componentProps = defineProps<AgentMessageListProps>()
const virtuosoRef = shallowRef<VirtualListHandle | null>(null)
const scrollerRef = shallowRef<HTMLElement | null>(null)
const lastSessionRef = shallowRef<string | null>(null)
const pendingScrollRef = shallowRef(true)
const settleTimerRef = shallowRef<number | null>(null)
const heightScrollRafRef = shallowRef<number | null>(null)
const prevStreamingRef = shallowRef(false)
const initialTopMostItemIndex = computed(() => ({
  index: 'LAST' as const,
  align: 'end' as const
}))
const turns = computed(() => groupTurns(componentProps.messages))
const scrollToBottom = () => {
  virtuosoRef.value?.scrollToIndex({
    index: 'LAST',
    align: 'end',
    behavior: 'auto'
  })
  const scroller = scrollerRef.value
  if (scroller) {
    scroller.scrollTop = scroller.scrollHeight
  }
}
const stickToBottom = () => {
  const scroller = scrollerRef.value
  if (!scroller) return
  scroller.scrollTop = scroller.scrollHeight
}
const handleTotalListHeightChanged = () => {
  if (componentProps.isLoading) {
    return
  }
  const shouldStick = componentProps.isStreaming || pendingScrollRef.value
  if (!shouldStick) return
  if (heightScrollRafRef.value) {
    return
  }
  heightScrollRafRef.value = window.requestAnimationFrame(() => {
    heightScrollRafRef.value = null
    if (componentProps.isStreaming) {
      stickToBottom()
    } else {
      scrollToBottom()
    }
  })
}

// 三连击选段拦截：阻止浏览器把选区扩散到相邻消息 手动只选中被点击的块级元素
const handleTripleClickDown = (e: MouseEvent) => {
  if (e.detail < 3) return
  e.preventDefault()
  const target = e.target
  const item = e.currentTarget
  if (!(target instanceof Element) || !(item instanceof HTMLElement)) return
  const block = target.closest('p, li, h1, h2, h3, h4, h5, h6, pre, blockquote, td, th')
  const container = block && item.contains(block) ? block : item
  const sel = window.getSelection()
  if (sel) {
    const range = document.createRange()
    range.selectNodeContents(container)
    sel.removeAllRanges()
    sel.addRange(range)
  }
}
const Header = computed(() => {
  const Comp = () =>
    createVNode(
      'div',
      {
        'aria-hidden': 'true',
        class: 'agent-message-list-stream-spacer'
      },
      null
    )
  Comp
  return Comp
})
const Footer = computed(() => {
  const Comp = () =>
    createVNode(
      'div',
      {
        'aria-hidden': 'true',
        class: 'agent-message-list-stream-spacer'
      },
      null
    )
  Comp
  return Comp
})
watchEffectWithCleanup(
  () => {
    const nextKey = componentProps.sessionKey ?? 'empty'
    if (lastSessionRef.value !== nextKey) {
      lastSessionRef.value = nextKey
      pendingScrollRef.value = true
      if (settleTimerRef.value) {
        window.clearTimeout(settleTimerRef.value)
        settleTimerRef.value = null
      }
    }
  },
  () => [componentProps.sessionKey]
)
watchEffectWithCleanup(
  () => {
    const wasStreaming = prevStreamingRef.value
    prevStreamingRef.value = componentProps.isStreaming
    if (!wasStreaming && componentProps.isStreaming) {
      stickToBottom()
      const timer = window.setTimeout(stickToBottom, 120)
      return () => window.clearTimeout(timer)
    }
    if (wasStreaming && !componentProps.isStreaming) {
      scrollToBottom()
      const timer = window.setTimeout(scrollToBottom, 120)
      const lateTimer = window.setTimeout(scrollToBottom, 360)
      return () => {
        window.clearTimeout(timer)
        window.clearTimeout(lateTimer)
      }
    }
    return
  },
  () => [componentProps.isStreaming, stickToBottom, scrollToBottom]
)
watchEffectWithCleanup(
  () => {
    if (
      !pendingScrollRef.value ||
      componentProps.isStreaming ||
      componentProps.isLoading ||
      componentProps.messages.length === 0
    ) {
      return
    }
    let attempts = 0
    let rafId = 0
    let active = true
    const run = () => {
      scrollToBottom()
      attempts += 1
      if (attempts < 3) {
        rafId = window.requestAnimationFrame(run)
      }
    }
    run()
    const timer = window.setTimeout(scrollToBottom, 240)
    const lateTimer = window.setTimeout(scrollToBottom, 900)
    const handleLoad = () => {
      if (active) {
        scrollToBottom()
      }
    }
    if (document.readyState === 'complete') {
      handleLoad()
    } else {
      window.addEventListener('load', handleLoad, {
        once: true
      })
    }
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) {
          scrollToBottom()
        }
      })
    }
    if (settleTimerRef.value) {
      window.clearTimeout(settleTimerRef.value)
    }
    settleTimerRef.value = window.setTimeout(() => {
      pendingScrollRef.value = false
      settleTimerRef.value = null
    }, 1500)
    return () => {
      active = false
      window.cancelAnimationFrame(rafId)
      window.clearTimeout(timer)
      window.clearTimeout(lateTimer)
      if (settleTimerRef.value) {
        window.clearTimeout(settleTimerRef.value)
        settleTimerRef.value = null
      }
      window.removeEventListener('load', handleLoad)
    }
  },
  () => [
    componentProps.messages.length,
    componentProps.isStreaming,
    componentProps.isLoading,
    componentProps.sessionKey,
    scrollToBottom
  ]
)
mountEffect(() => {
  return () => {
    if (heightScrollRafRef.value) {
      window.cancelAnimationFrame(heightScrollRafRef.value)
      heightScrollRafRef.value = null
    }
    if (settleTimerRef.value) {
      window.clearTimeout(settleTimerRef.value)
      settleTimerRef.value = null
    }
  }
})
</script>

<template>
  <template v-if="componentProps.messages.length === 0">
    <template v-if="componentProps.isLoading">
      <div class="agent-stream agent-message-list-section"></div>
    </template>
    <template v-else>
      <div class="agent-stream agent-message-list-section">
        <AgentWelcomeScreen />
      </div>
    </template>
  </template>
  <template v-else>
    <VirtualList
      :key="componentProps.sessionKey ?? 'empty'"
      :ref="(element) => (virtuosoRef = resolveElement(element))"
      :data="turns"
      :initialTopMostItemIndex="initialTopMostItemIndex"
      :followOutput="false"
      :scrollerRef="
        (node: HTMLElement | null) => {
          scrollerRef = node as HTMLElement | null
        }
      "
      :totalListHeightChanged="handleTotalListHeightChanged"
      class="agent-stream agent-message-list-section"
      :components="{ Header: Header, List: AgentMessageRows, Footer: Footer }"
      :itemContent="
        (_index: number, turn: AgentTurn) =>
          createVNode(
            'div',
            { 'data-turn-id': turn.id, class: 'agent-message-list-turn', onMousedown: handleTripleClickDown },
            [createVNode(AgentTurnItem, { turn: turn }, null)]
          )
      "
    />
  </template>
</template>

<style scoped>
:global(.agent-message-list-stream-spacer) {
  height: 1.5rem;
}

:global(.agent-message-list-section) {
  height: 100%;
}

:global(.agent-message-list-turn) {
  padding-bottom: 1rem;
}
</style>
