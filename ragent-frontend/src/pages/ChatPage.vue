<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ChatInput from '@/components/chat/ChatInput.vue'
import { MessageList } from '@/components/chat/MessageList'
import SourcesPanel from '@/components/chat/SourcesPanel.vue'
import MainLayout from '@/components/layout/MainLayout.vue'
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
        void router.replace('/chat')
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
    if (id && id !== sessionId.value) void router.replace('/chat/' + id)
  }
)
</script>

<template>
  <MainLayout>
    <div class="flex h-full">
      <div class="flex h-full min-w-0 flex-1 flex-col bg-white">
        <div class="flex-1 min-h-0">
          <MessageList
            :messages="chat.messages"
            :is-loading="chat.isLoading"
            :is-streaming="chat.isStreaming"
            :session-key="chat.currentSessionId"
          />
        </div>
        <div v-if="!showWelcome" class="relative z-20 bg-white">
          <div class="mx-auto max-w-[840px] px-6 pt-1 pb-4">
            <ChatInput />
          </div>
        </div>
      </div>
      <SourcesPanel />
    </div>
  </MainLayout>
</template>
