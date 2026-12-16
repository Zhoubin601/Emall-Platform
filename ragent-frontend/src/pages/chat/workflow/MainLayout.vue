<script setup lang="ts">
import { refSetter } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { Github, Menu } from 'lucide-vue-next'
import { Button } from '@/components/ui/button.vue'
import { GITHUB_REPOSITORY_URL, useGitHubStars } from '@/composables/useGitHubStars'
import { useChatStore } from '@/stores/chatStore'
import Sidebar from './Sidebar.vue'
const sidebarOpen = shallowRef(false),
  setSidebarOpen = refSetter(sidebarOpen)

const chat = useChatStore()
const starCount = useGitHubStars()
const currentSession = computed(() =>
  chat.sessions.find((session) => session.id === chat.currentSessionId)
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
  <div class="main-layout-section">
    <Sidebar :isOpen="sidebarOpen" @close="() => setSidebarOpen(false)" />
    <div class="main-layout-stack">
      <header class="main-layout-header">
        <div class="main-layout-section-2">
          <div class="main-layout-row">
            <Button
              variant="ghost"
              size="icon"
              @click="setSidebarOpen((prev) => !prev)"
              aria-label="切换侧边栏"
              className="main-layout-button"
              ><Menu class="main-layout-menu"
            /></Button>
            <p class="main-layout-text">
              {{ currentSession?.title || '新对话' }}
            </p>
          </div>
          <div class="main-layout-row">
            <a
              :href="GITHUB_REPOSITORY_URL"
              target="_blank"
              rel="noreferrer"
              class="main-layout-a"
              aria-label="打开 GitHub 仓库"
            >
              <Github class="main-layout-github" />
              <span class="main-layout-label">Star</span>
              <span class="main-layout-label-2">
                {{ starLabel }}
              </span>
            </a>
          </div>
        </div>
      </header>
      <main class="main-layout-main">
        <slot />
      </main>
    </div>
  </div>
</template>

<style scoped>
:where(.main-layout-section):is(.main-layout-section) {
  display: flex;
  min-height: 100vh;
  --tw-bg-opacity: 1;
  background-color: rgb(250 250 250 / var(--tw-bg-opacity, 1));
}

:where(.main-layout-stack):is(.main-layout-stack) {
  display: flex;
  min-width: 0;
  min-height: 100vh;
  flex: 1 1 0%;
  flex-direction: column;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
}

:where(.main-layout-header):is(.main-layout-header) {
  position: sticky;
  top: 0px;
  z-index: 20;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
}

:where(.main-layout-section-2):is(.main-layout-section-2) {
  display: flex;
  height: 4rem;
  align-items: center;
  justify-content: space-between;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
}

:where(.main-layout-row):is(.main-layout-row) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.main-layout-button):is(.main-layout-button) {
  --tw-text-opacity: 1;
  color: rgb(107 114 128 / var(--tw-text-opacity, 1));
}

:where(.main-layout-button):is(.main-layout-button):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(243 244 246 / var(--tw-bg-opacity, 1));
}

:where(.main-layout-menu):is(.main-layout-menu) {
  height: 1.25rem;
  width: 1.25rem;
}

:where(.main-layout-text):is(.main-layout-text) {
  font-size: 1rem;
  line-height: 1.5rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(17 24 39 / var(--tw-text-opacity, 1));
}

:where(.main-layout-a):is(.main-layout-a) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.75rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(229 231 235 / var(--tw-border-opacity, 1));
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(75 85 99 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke, opacity, box-shadow, transform, filter, backdrop-filter;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.main-layout-a):is(.main-layout-a):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(243 244 246 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(17 24 39 / var(--tw-text-opacity, 1));
}

:where(.main-layout-github):is(.main-layout-github) {
  height: 1rem;
  width: 1rem;
}

:where(.main-layout-label):is(.main-layout-label) {
  font-weight: 500;
}

:where(.main-layout-label-2):is(.main-layout-label-2) {
  border-radius: 9999px;
  --tw-bg-opacity: 1;
  background-color: rgb(243 244 246 / var(--tw-bg-opacity, 1));
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(75 85 99 / var(--tw-text-opacity, 1));
}

:where(.main-layout-main):is(.main-layout-main) {
  min-height: 0px;
  flex: 1 1 0%;
  overflow: hidden;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
}

@media (min-width: 1024px) {
  :where(.main-layout-button):is(.main-layout-button) {
    display: none;
  }
}
</style>
