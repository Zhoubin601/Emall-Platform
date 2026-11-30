<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AgentChatInput from '@/components/agent/AgentChatInput.vue'
import { AgentLayout } from '@/components/agent/AgentLayout'
import { AgentMessageList } from '@/components/agent/AgentMessageList'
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
      if (ready && !chat.sessions.some((session) => session.id === id)) {
        chat.startNewChat()
        void router.replace('/chat')
      } else {
        void chat.loadMessages(id).catch(() => null)
      }
    } else if (ready && !chat.isCreatingNew && !chat.currentSessionId) {
      chat.startNewChat()
    }
  },
  { immediate: true }
)

watch(
  () => chat.currentSessionId,
  (id) => {
    if (id && !sessionId.value) void router.replace('/chat/' + id)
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
