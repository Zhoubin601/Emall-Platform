<script setup lang="ts">
import { computed } from 'vue'
import { Github, Menu } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { useGitHubStars } from '@/hooks/useGitHubStars'
import { useChatStore } from '@/stores/chatStore'
interface HeaderProps {
  onToggleSidebar: () => void
}
const componentProps = defineProps<HeaderProps>()
const _store = useChatStore()
const starCount = useGitHubStars()
const currentSession = computed(() =>
  _store.sessions.find((session) => session.id === _store.currentSessionId)
)
const starLabel = computed(() => {
  if (starCount.value === null) return '--'
  if (starCount.value < 1000) return String(starCount.value)
  const rounded = Math.round((starCount.value / 1000) * 10) / 10
  const text = String(rounded).replace(/\.0$/, '')
  return `${text}k`
})
</script>

<template>
  <header class="sticky top-0 z-20 bg-white">
    <div class="flex h-16 items-center justify-between px-6">
      <div class="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          @click="componentProps.onToggleSidebar"
          aria-label="切换侧边栏"
          className="text-gray-500 hover:bg-gray-100 lg:hidden"
          ><Menu class="h-5 w-5"
        /></Button>
        <p class="text-base font-medium text-gray-900">
          {{ currentSession?.title || '新对话' }}
        </p>
      </div>
      <div class="flex items-center gap-2">
        <a
          href="https://github.com/nageoffer/ragent"
          target="_blank"
          rel="noreferrer"
          class="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-1.5 text-sm text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
          aria-label="打开 GitHub 仓库"
        >
          <Github class="h-4 w-4" />
          <span class="font-medium">Star</span>
          <span class="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
            {{ starLabel }}
          </span>
        </a>
      </div>
    </div>
  </header>
</template>
