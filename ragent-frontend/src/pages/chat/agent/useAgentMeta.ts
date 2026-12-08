import { onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { getAgentMeta } from '@/services/agentService'
import type { AgentEngineMeta } from '@/types/agent'

export type AgentMetaState =
  | { status: 'probing' }
  | { status: 'online'; meta: AgentEngineMeta }
  | { status: 'offline'; message: string }

export function useAgentMeta() {
  const state = shallowRef<AgentMetaState>({ status: 'probing' })
  let active = true

  onMounted(async () => {
    try {
      const meta = await getAgentMeta()
      if (active) state.value = { status: 'online', meta }
    } catch (error) {
      if (active) {
        state.value = { status: 'offline', message: (error as Error).message || '连接失败' }
      }
    }
  })
  onBeforeUnmount(() => { active = false })

  return state
}
