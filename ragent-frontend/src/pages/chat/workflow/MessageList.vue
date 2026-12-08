<script setup lang="ts">
defineOptions({
  name: 'MessageList',
  inheritAttrs: false
})
import { createVNode, defineComponent, computed, shallowRef } from 'vue'
import { refSetter, mountEffect, watchEffectWithCleanup, resolveElement } from '@/composables/component'
import { VirtualList, type VirtualListHandle } from '../virtual-list'
import MessageItem from './MessageItem.vue'
import { QuestionRail, type QuestionRailItem } from './QuestionRail.vue'
import WelcomeScreen from './WelcomeScreen.vue'
import { cn } from '@/lib/utils'
import { useChatStore } from '@/stores/chatStore'
import type { Message } from '@/types'
interface MessageListProps {
  messages: Message[]
  isLoading: boolean
  isStreaming: boolean
  sessionKey?: string | null
}
const MessageRows = defineComponent({
  name: 'MessageRows',
  setup(_, { slots }) {
    return () =>
      createVNode(
        'div',
        {
          class: 'message-list-stack'
        },
        [slots.default?.()]
      )
  }
})
const componentProps = defineProps<MessageListProps>()
const virtuosoRef = shallowRef<VirtualListHandle | null>(null)
const scrollerRef = shallowRef<HTMLElement | null>(null)
const lastSessionRef = shallowRef<string | null>(null)
const pendingScrollRef = shallowRef(true)
const settleTimerRef = shallowRef<number | null>(null)
const heightScrollRafRef = shallowRef<number | null>(null)
const prevStreamingRef = shallowRef(false)
const recommendReveal = computed(() => ((state) => state.recommendReveal)(useChatStore()))
const initialTopMostItemIndex = computed(() => ({
  index: 'LAST' as const,
  align: 'end' as const
}))
const visibleEnd = shallowRef(0),
  setVisibleEnd = refSetter(visibleEnd)
const userQuestions = computed<QuestionRailItem[]>(() => {
  const items: QuestionRailItem[] = []
  componentProps.messages.forEach((msg, flatIndex) => {
    if (msg.role !== 'user') return
    const text = msg.content.replace(/\s+/g, ' ').trim()
    if (!text) return
    items.push({
      id: msg.id,
      flatIndex,
      text
    })
  })
  return items
})
const activeQuestionId = computed(() => {
  if (userQuestions.value.length === 0) return null
  let last: string | null = userQuestions.value[0].id
  for (const q of userQuestions.value) {
    if (q.flatIndex <= visibleEnd.value) {
      last = q.id
    } else {
      break
    }
  }
  return last
})
const handleSelectQuestion = (flatIndex: number) => {
  virtuosoRef.value?.scrollToIndex({
    index: flatIndex,
    align: 'start',
    behavior: 'smooth'
  })
}
const handleRangeChanged = (range: { startIndex: number; endIndex: number }) => {
  setVisibleEnd(range.endIndex)
}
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

// Intercept triple-click at mousedown phase to prevent browser from
// extending paragraph selection across sibling message boundaries.
// preventDefault() stops the default selection, then we manually select
// only the clicked block-level element's contents.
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
const Footer = computed(() => {
  const Comp = () =>
    createVNode(
      'div',
      {
        'aria-hidden': 'true',
        class: 'message-list-section'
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

// 展开推荐面板后把该条滚入视口：直接量真实 DOM 几何 不依赖 VirtualList 的尺寸缓存
// 缓存滞后会按面板展开前的旧高度欠滚 使变高的面板落到折叠线下 被输入框遮挡
// 面板从骨架→问题会再次变高 故 ready 时会重新触发本效果按最终高度对齐 并在淡入动画结束后补一次精确贴齐
watchEffectWithCleanup(
  () => {
    if (!recommendReveal.value) return
    const revealId = recommendReveal.value.id
    const revealBottom = (behavior: ScrollBehavior) => {
      const scroller = scrollerRef.value
      if (!scroller) return
      const el = scroller.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(revealId)}"]`)
      if (!el) return
      const gap = 12 // 面板底部与输入框留出的呼吸间距
      const delta = el.getBoundingClientRect().bottom - (scroller.getBoundingClientRect().bottom - gap)
      // 仅在被遮挡时下滚露出 已完整可见则不上滚 避免打断阅读
      if (delta > 0) {
        scroller.scrollTo({
          top: scroller.scrollTop + delta,
          behavior
        })
      }
    }
    const smoothTimer = window.setTimeout(() => revealBottom('smooth'), 100)
    const snapTimer = window.setTimeout(() => revealBottom('auto'), 420)
    return () => {
      window.clearTimeout(smoothTimer)
      window.clearTimeout(snapTimer)
    }
  },
  () => [recommendReveal.value]
)
</script>

<template>
  <template v-if="componentProps.messages.length === 0">
    <template v-if="componentProps.isLoading">
      <div class="message-list-section-2"></div>
    </template>
    <template v-else>
      <WelcomeScreen />
    </template>
  </template>
  <template v-else>
    <div class="message-list-section-3">
      <VirtualList
        :key="componentProps.sessionKey ?? 'empty'"
        :ref="(element) => (virtuosoRef = resolveElement(element))"
        :data="componentProps.messages"
        :initialTopMostItemIndex="initialTopMostItemIndex"
        :followOutput="false"
        :scrollerRef="
          (node: HTMLElement | null) => {
            scrollerRef = node as HTMLElement | null
          }
        "
        :totalListHeightChanged="handleTotalListHeightChanged"
        :rangeChanged="handleRangeChanged"
        class="message-list-section-2"
        :components="{ List: MessageRows, Footer: Footer }"
        :itemContent="
          (index: number, message: Message) =>
            createVNode(
              'div',
              {
                'data-message-id': message.id,
                class: cn(index === componentProps.messages.length - 1 && 'message-list-section-4'),
                onMousedown: handleTripleClickDown
              },
              [createVNode(MessageItem, { message: message }, null)]
            )
        "
      />
      <QuestionRail :items="userQuestions" :activeId="activeQuestionId" @select="handleSelectQuestion" />
    </div>
  </template>
</template>

<style scoped>
:global(.message-list-stack) {
  margin-left: auto;
  margin-right: auto;
  max-width: 840px;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
  padding-top: 2.5rem;
  padding-bottom: 0.5rem;
}

:global(.message-list-stack > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(2.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(2.5rem * var(--tw-space-y-reverse));
}

:where(.message-list-section):is(.message-list-section) {
  height: 2rem;
}

:global(.message-list-section-2) {
  height: 100%;
}

:where(.message-list-section-3):is(.message-list-section-3) {
  position: relative;
  height: 100%;
}

:global(.message-list-section-4) {
  animation: fade-up 0.35s ease-out;
}

@media (min-width: 768px) {
  :global(.message-list-stack) {
    padding-left: 2rem;
    padding-right: 2rem;
  }
}

@keyframes fade-up {
    0% {
        opacity: 0;
        transform: translateY(10px)
    }
    100% {
        opacity: 1;
        transform: translateY(0)
    }
}
</style>
