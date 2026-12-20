<script setup lang="ts">
import { onMounted } from 'vue'
import Loading from '@/components/common/Loading.vue'
import AgentChatPage from './agent/AgentChatPage.vue'
import ChatPage from './workflow/ChatPage.vue'
import { useEngineStore } from '@/stores/engineStore'

const engine = useEngineStore()
onMounted(() => {
  void engine.initialize()
})
</script>

<template>
  <div v-if="!engine.engineType" class="chat-entry-loading">
    <Loading />
  </div>
  <AgentChatPage v-else-if="engine.engineType === 'agent'" />
  <ChatPage v-else />
</template>

<style scoped>
.chat-entry-loading {
  display: flex;
  height: 100vh;
  align-items: center;
  justify-content: center;
  background-color: #edf6ff;
  --ragent-muted-text: #425e7e;
}
</style>
