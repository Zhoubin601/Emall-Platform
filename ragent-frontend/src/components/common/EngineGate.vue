<script setup lang="ts">
import { onMounted } from 'vue'
import Loading from '@/components/common/Loading.vue'
import AgentChatPage from '@/pages/AgentChatPage.vue'
import ChatPage from '@/pages/ChatPage.vue'
import { useEngineStore } from '@/stores/engineStore'

const engine = useEngineStore()
onMounted(() => {
  void engine.initialize()
})
</script>

<template>
  <div v-if="!engine.engineType" class="flex h-screen items-center justify-center bg-white">
    <Loading />
  </div>
  <AgentChatPage v-else-if="engine.engineType === 'agent'" />
  <ChatPage v-else />
</template>
