<script setup lang="ts">
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { ChevronDown, Copy, ThumbsDown, ThumbsUp } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button.vue'
import { ThumbDownFilledIcon, ThumbUpFilledIcon } from './ThumbIcons.vue'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu.vue'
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
        'feedback-buttons-row',
        componentProps.alwaysVisible || held
          ? 'feedback-buttons-section'
          : 'feedback-buttons-section-2',
        componentProps.className
      )
    "
  >
    <!-- 复制：图标 + 下拉箭头一体 悬停整块高亮 仅悬停箭头才向上展开菜单 -->
    <div class="group/copy feedback-buttons-section-3">
      <button
        type="button"
        @click="() => handleCopy('text')"
        aria-label="复制内容"
        class="feedback-buttons-button"
      >
        <Copy class="feedback-buttons-copy" />
      </button>
      <DropdownMenu :open="copyOpen" @update:open="setCopyOpen" :modal="false"
        ><DropdownMenuTrigger
          aria-label="复制选项"
          @mouseenter="openCopyMenu"
          @mouseleave="scheduleCloseCopyMenu"
          className="feedback-buttons-dropdown-menu-trigger"
          ><ChevronDown
            :class="
              cn('feedback-buttons-chevron-down', copyOpen && 'feedback-buttons-chevron-down-2')
            " /></DropdownMenuTrigger
        ><DropdownMenuContent
          side="bottom"
          align="start"
          :sideOffset="6"
          @mouseenter="openCopyMenu"
          @mouseleave="scheduleCloseCopyMenu"
          @close-auto-focus="(event: Event) => event.preventDefault()"
          className="feedback-buttons-dropdown-menu-content"
          ><DropdownMenuItem
            @select="() => handleCopy('markdown')"
            className="feedback-buttons-dropdown-menu-item"
            >复制为 Markdown</DropdownMenuItem
          ><DropdownMenuItem
            @select="() => handleCopy('text')"
            className="feedback-buttons-dropdown-menu-item"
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
          'feedback-buttons-button-2',
          componentProps.feedback === 'like'
            ? 'feedback-buttons-button-3'
            : 'feedback-buttons-button-4'
        )
      "
      ><template v-if="componentProps.feedback === 'like'"
        ><ThumbUpFilledIcon className="feedback-buttons-copy" /></template
      ><template v-else><ThumbsUp class="feedback-buttons-copy" /></template
    ></Button>
    <Button
      variant="ghost"
      size="icon"
      @click="() => handleFeedback('dislike')"
      aria-label="点踩"
      :className="
        cn(
          'feedback-buttons-button-2',
          componentProps.feedback === 'dislike'
            ? 'feedback-buttons-button-3'
            : 'feedback-buttons-button-4'
        )
      "
      ><template v-if="componentProps.feedback === 'dislike'"
        ><ThumbDownFilledIcon className="feedback-buttons-copy" /></template
      ><template v-else><ThumbsDown class="feedback-buttons-copy" /></template
    ></Button>
  </div>
</template>

<style scoped>
:where(.feedback-buttons-row):is(.feedback-buttons-row) {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

:where(.feedback-buttons-section):is(.feedback-buttons-section) {
  opacity: 1;
}

:where(.feedback-buttons-section-2):is(.feedback-buttons-section-2) {
  pointer-events: none;
  opacity: 0;
}

.group:hover :where(.feedback-buttons-section-2):is(.feedback-buttons-section-2) {
  pointer-events: auto;
  opacity: 1;
}

:where(.feedback-buttons-section-3):is(.feedback-buttons-section-3) {
  display: flex;
  align-items: center;
  border-radius: 0.375rem;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.feedback-buttons-section-3):is(.feedback-buttons-section-3):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
}

:where(.feedback-buttons-button):is(.feedback-buttons-button) {
  display: flex;
  height: 1.75rem;
  align-items: center;
  border-top-left-radius: 0.375rem;
  border-bottom-left-radius: 0.375rem;
  padding-left: 0.5rem;
  padding-right: 0.125rem;
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
  outline: 2px solid transparent;
  outline-offset: 2px;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

.group\/copy:hover :where(.feedback-buttons-button):is(.feedback-buttons-button) {
  --tw-text-opacity: 1;
  color: rgb(102 102 102 / var(--tw-text-opacity, 1));
}

:where(.feedback-buttons-copy):is(.feedback-buttons-copy) {
  height: 1rem;
  width: 1rem;
}

:where(.feedback-buttons-dropdown-menu-trigger):is(.feedback-buttons-dropdown-menu-trigger) {
  display: flex;
  height: 1.75rem;
  align-items: center;
  border-top-right-radius: 0.375rem;
  border-bottom-right-radius: 0.375rem;
  padding-left: 0px;
  padding-right: 0.375rem;
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
  outline: 2px solid transparent;
  outline-offset: 2px;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

.group\/copy:hover :where(.feedback-buttons-dropdown-menu-trigger):is(.feedback-buttons-dropdown-menu-trigger) {
  --tw-text-opacity: 1;
  color: rgb(102 102 102 / var(--tw-text-opacity, 1));
}

:where(.feedback-buttons-chevron-down):is(.feedback-buttons-chevron-down) {
  height: 0.75rem;
  width: 0.75rem;
  transition-property: transform;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 200ms;
}

:where(.feedback-buttons-chevron-down-2):is(.feedback-buttons-chevron-down-2) {
  --tw-rotate: 180deg;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:global(.feedback-buttons-dropdown-menu-content) {
  min-width: 9rem;
}

:where(.feedback-buttons-dropdown-menu-item):is(.feedback-buttons-dropdown-menu-item):focus {
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
}

:where(.feedback-buttons-button-2):is(.feedback-buttons-button-2) {
  height: 1.75rem;
  width: 1.75rem;
  border-radius: 0.375rem;
}

:where(.feedback-buttons-button-2):is(.feedback-buttons-button-2):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
}

:where(.feedback-buttons-button-3):is(.feedback-buttons-button-3) {
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
}

:where(.feedback-buttons-button-4):is(.feedback-buttons-button-4) {
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
}

:where(.feedback-buttons-button-4):is(.feedback-buttons-button-4):hover {
  --tw-text-opacity: 1;
  color: rgb(102 102 102 / var(--tw-text-opacity, 1));
}
</style>
