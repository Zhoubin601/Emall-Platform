<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AgentChatInput from './AgentChatInput.vue'
import AgentLayout from './AgentLayout.vue'
import AgentMessageList from './AgentMessageList.vue'
import { useAgentChatStore } from '@/stores/agentChatStore'

const route = useRoute()
const router = useRouter()
const chat = useAgentChatStore()
const sessionsReady = ref(false)
const sessionId = computed(() =>
  typeof route.params.sessionId === 'string' ? route.params.sessionId : undefined
)

onMounted(async () => {
  await chat.loadSessions().catch(() => null)
  sessionsReady.value = true
})

watch(
  [sessionId, sessionsReady],
  ([id, ready]) => {
    if (id) {
      if (ready && !(id === chat.currentSessionId && chat.isStreaming) && !chat.sessions.some((session) => session.id === id)) {
        chat.startNewChat()
        void router.replace({ name: 'Chat', params: { sessionId: '' } })
      } else {
        void chat.loadMessages(id).catch(() => null)
      }
    } else if (ready && !chat.isStreaming && !chat.messages.length && !chat.isCreatingNew && !chat.currentSessionId) {
      chat.startNewChat()
    }
  },
  { immediate: true }
)

watch(
  () => chat.currentSessionId,
  (id) => {
    if (id && !sessionId.value) void router.replace({ name: 'Chat', params: { sessionId: id } })
  }
)
</script>

<template>
  <AgentLayout>
    <AgentMessageList
      :messages="chat.messages"
      :is-loading="chat.isLoading"
      :is-streaming="chat.isStreaming"
      :session-key="chat.currentSessionId"
    />
    <AgentChatInput />
  </AgentLayout>
</template>
