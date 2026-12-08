<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ChatInput from './ChatInput.vue'
import MessageList from './MessageList.vue'
import SourcesPanel from './SourcesPanel.vue'
import MainLayout from './MainLayout.vue'
import { useChatStore } from '@/stores/chatStore'

const route = useRoute()
const router = useRouter()
const chat = useChatStore()
const sessionsReady = ref(false)
const sessionId = computed(() =>
  typeof route.params.sessionId === 'string' ? route.params.sessionId : undefined
)
const showWelcome = computed(() => chat.messages.length === 0 && !chat.isLoading)

onMounted(async () => {
  await chat.fetchSessions().catch(() => null)
  sessionsReady.value = true
})

watch(
  [sessionId, sessionsReady],
  ([id, ready]) => {
    if (id) {
      if (ready && !chat.sessions.some((session) => session.id === id)) {
        void chat.createSession().catch(() => null)
        void router.replace({ name: 'Chat', params: { sessionId: '' } })
      } else {
        void chat.selectSession(id).catch(() => null)
      }
    } else if (ready && !chat.isCreatingNew && !chat.currentSessionId) {
      void chat.createSession().catch(() => null)
    }
  },
  { immediate: true }
)

watch(
  () => chat.currentSessionId,
  (id) => {
    if (id && id !== sessionId.value) void router.replace({ name: 'Chat', params: { sessionId: id } })
  }
)
</script>

<template>
  <MainLayout>
    <div class="chat-section">
      <div class="chat-stack">
        <div class="chat-section-2">
          <MessageList
            :messages="chat.messages"
            :is-loading="chat.isLoading"
            :is-streaming="chat.isStreaming"
            :session-key="chat.currentSessionId"
          />
        </div>
        <div v-if="!showWelcome" class="chat-section-3">
          <div class="chat-section-4">
            <ChatInput />
          </div>
        </div>
      </div>
      <SourcesPanel />
    </div>
  </MainLayout>
</template>

<style scoped>
:where(.chat-section):is(.chat-section) {
  display: flex;
  height: 100%;
}

:where(.chat-stack):is(.chat-stack) {
  display: flex;
  height: 100%;
  min-width: 0px;
  flex: 1 1 0%;
  flex-direction: column;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
}

:where(.chat-section-2):is(.chat-section-2) {
  min-height: 0px;
  flex: 1 1 0%;
}

:where(.chat-section-3):is(.chat-section-3) {
  position: relative;
  z-index: 20;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
}

:where(.chat-section-4):is(.chat-section-4) {
  margin-left: auto;
  margin-right: auto;
  max-width: 840px;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
  padding-top: 0.25rem;
  padding-bottom: 1rem;
}
</style>
