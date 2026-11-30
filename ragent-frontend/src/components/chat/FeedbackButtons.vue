<script setup lang="ts">
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { ChevronDown, Copy, ThumbsDown, ThumbsUp } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import { ThumbDownFilledIcon, ThumbUpFilledIcon } from '@/components/chat/ThumbIcons'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { markdownToPlainText } from '@/lib/markdownToText'
import { useChatStore } from '@/stores/chatStore'
import type { FeedbackValue } from '@/types'
interface FeedbackButtonsProps {
  messageId: string
  feedback: FeedbackValue
  content: string
  className?: string
  alwaysVisible?: boolean
}
const HOLD_AFTER_INTERACTION_MS = 3000
// 悬停离开后延迟关闭复制菜单 留出移动到菜单的余量
// 悬停离开后延迟关闭复制菜单 留出移动到菜单的余量
const COPY_MENU_CLOSE_DELAY_MS = 130
const componentProps = defineProps<FeedbackButtonsProps>()
const submitFeedback = computed(() => ((state) => state.submitFeedback)(useChatStore()))
const held = shallowRef(false),
  setHeld = refSetter(held)
const copyOpen = shallowRef(false),
  setCopyOpen = refSetter(copyOpen)
const hideTimerRef = shallowRef<number | null>(null)
const copyTimerRef = shallowRef<number | null>(null)
const cancelHideTimer = () => {
  if (hideTimerRef.value) {
    window.clearTimeout(hideTimerRef.value)
    hideTimerRef.value = null
  }
}
const cancelCopyTimer = () => {
  if (copyTimerRef.value) {
    window.clearTimeout(copyTimerRef.value)
    copyTimerRef.value = null
  }
}
const markInteracted = () => {
  cancelHideTimer()
  setHeld(true)
}
const handleMouseEnter = () => {
  if (held.value) cancelHideTimer()
}
const handleMouseLeave = () => {
  if (!held.value) return
  cancelHideTimer()
  hideTimerRef.value = window.setTimeout(() => {
    hideTimerRef.value = null
    setHeld(false)
  }, HOLD_AFTER_INTERACTION_MS)
}

// 悬停打开复制菜单 移入触发区或菜单即保持打开
// 悬停打开复制菜单 移入触发区或菜单即保持打开
const openCopyMenu = () => {
  cancelCopyTimer()
  setCopyOpen(true)
}
const scheduleCloseCopyMenu = () => {
  cancelCopyTimer()
  copyTimerRef.value = window.setTimeout(() => {
    copyTimerRef.value = null
    setCopyOpen(false)
  }, COPY_MENU_CLOSE_DELAY_MS)
}
const handleFeedback = (value: FeedbackValue) => {
  markInteracted()
  const next = componentProps.feedback === value ? null : value
  submitFeedback.value(componentProps.messageId, next).catch(() => null)
}
const handleCopy = async (mode: 'text' | 'markdown') => {
  markInteracted()
  cancelCopyTimer()
  setCopyOpen(false)
  const value =
    mode === 'markdown' ? componentProps.content : markdownToPlainText(componentProps.content)
  try {
    await navigator.clipboard.writeText(value)
    toast.success(mode === 'markdown' ? '已复制 Markdown' : '复制成功')
  } catch {
    toast.error('复制失败')
  }
}
watchEffectWithCleanup(
  () => () => {
    cancelHideTimer()
    cancelCopyTimer()
  },
  () => [cancelHideTimer, cancelCopyTimer]
)
</script>

<template>
  <div
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
    :class="
      cn(
        'flex items-center gap-1',
        componentProps.alwaysVisible || held
          ? 'opacity-100'
          : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100',
        componentProps.className
      )
    "
  >
    <!-- 复制：图标 + 下拉箭头一体 悬停整块高亮 仅悬停箭头才向上展开菜单 -->
    <div class="group/copy flex items-center rounded-md transition-colors hover:bg-[#F5F5F5]">
      <button
        type="button"
        @click="() => handleCopy('text')"
        aria-label="复制内容"
        class="flex h-7 items-center rounded-l-md pl-2 pr-0.5 text-[#999999] outline-none transition-colors group-hover/copy:text-[#666666]"
      >
        <Copy class="h-4 w-4" />
      </button>
      <DropdownMenu :open="copyOpen" @update:open="setCopyOpen" :modal="false"
        ><DropdownMenuTrigger
          aria-label="复制选项"
          @mouseenter="openCopyMenu"
          @mouseleave="scheduleCloseCopyMenu"
          className="flex h-7 items-center rounded-r-md pl-0 pr-1.5 text-[#999999] outline-none transition-colors group-hover/copy:text-[#666666]"
          ><ChevronDown
            :class="
              cn('h-3 w-3 transition-transform duration-200', copyOpen && 'rotate-180')
            " /></DropdownMenuTrigger
        ><DropdownMenuContent
          side="bottom"
          align="start"
          :sideOffset="6"
          @mouseenter="openCopyMenu"
          @mouseleave="scheduleCloseCopyMenu"
          @close-auto-focus="(event: Event) => event.preventDefault()"
          className="min-w-[9rem]"
          ><DropdownMenuItem
            @select="() => handleCopy('markdown')"
            className="focus:bg-[#F5F5F5] focus:text-[#1A1A1A]"
            >复制为 Markdown</DropdownMenuItem
          ><DropdownMenuItem
            @select="() => handleCopy('text')"
            className="focus:bg-[#F5F5F5] focus:text-[#1A1A1A]"
            >复制</DropdownMenuItem
          ></DropdownMenuContent
        ></DropdownMenu
      >
    </div>
    <Button
      variant="ghost"
      size="icon"
      @click="() => handleFeedback('like')"
      aria-label="点赞"
      :className="
        cn(
          'h-7 w-7 rounded-md hover:bg-[#F5F5F5]',
          componentProps.feedback === 'like'
            ? 'text-[#1A1A1A]'
            : 'text-[#999999] hover:text-[#666666]'
        )
      "
      ><template v-if="componentProps.feedback === 'like'"
        ><ThumbUpFilledIcon className="h-4 w-4" /></template
      ><template v-else><ThumbsUp class="h-4 w-4" /></template
    ></Button>
    <Button
      variant="ghost"
      size="icon"
      @click="() => handleFeedback('dislike')"
      aria-label="点踩"
      :className="
        cn(
          'h-7 w-7 rounded-md hover:bg-[#F5F5F5]',
          componentProps.feedback === 'dislike'
            ? 'text-[#1A1A1A]'
            : 'text-[#999999] hover:text-[#666666]'
        )
      "
      ><template v-if="componentProps.feedback === 'dislike'"
        ><ThumbDownFilledIcon className="h-4 w-4" /></template
      ><template v-else><ThumbsDown class="h-4 w-4" /></template
    ></Button>
  </div>
</template>
