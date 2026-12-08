<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Github, ShoppingBag } from 'lucide-vue-next'
import { GITHUB_REPOSITORY_URL, useGitHubStars } from '@/composables/useGitHubStars'
import { getMallOrigin } from '@/utils/mall'
import AgentRawLog from './AgentRawLog.vue'
import AgentSidebar from './AgentSidebar.vue'
import { useAgentMeta } from './useAgentMeta'

defineOptions({ inheritAttrs: false })

const rawOpen = shallowRef(false)
const meta = useAgentMeta()
const mallOrigin = getMallOrigin()

const starCount = useGitHubStars()
const starLabel = computed(() => starCount.value?.toLocaleString('en-US') ?? null)
const badgeName = computed(() => {
  if (meta.value.status === 'online') return meta.value.meta.framework
  return meta.value.status === 'probing' ? '探测中' : '离线'
})
</script>

<template>
  <div class="agent-app">
    <header class="agent-header">
      <div class="agent-brand">
        <span class="agent-wordmark">RAGENT</span>
        <span class="agent-brand-sep">/</span>
        <span class="agent-brand-tag">智能体</span>
      </div>
      <div class="agent-header-center">
        <span class="agent-badge">
          <span class="agent-dot" :data-status="meta.status" aria-hidden="true" />
          <span class="agent-badge-name">{{ badgeName }}</span>
        </span>
        <span v-if="meta.status === 'online'" class="agent-badge-model">{{
          meta.meta.model || '未配模型'
        }}</span>
        <span v-if="meta.status === 'offline'" class="agent-badge-err" :title="meta.message"
          >连接失败</span
        >
      </div>
      <div class="agent-header-right">
        <a class="agent-head-btn agent-mall-link" :href="mallOrigin">
          <ShoppingBag class="agent-header-icon" :stroke-width="1.5" aria-hidden="true" />
          返回商城
        </a>
        <a
          :href="GITHUB_REPOSITORY_URL"
          target="_blank"
          rel="noreferrer"
          class="agent-head-btn"
          data-github="true"
          aria-label="打开 GitHub 仓库"
        >
          <Github class="agent-header-icon" :stroke-width="1.5" />
          <span v-if="starLabel" class="agent-btn-glyph">{{ starLabel }}</span>
        </a>
        <button
          type="button"
          class="agent-head-btn"
          :data-on="rawOpen"
          :aria-pressed="rawOpen"
          @click="rawOpen = !rawOpen"
        >
          <span class="agent-btn-glyph">{ }</span> 原始帧
        </button>
      </div>
    </header>
    <div class="agent-body">
      <AgentSidebar />
      <main class="agent-main"><slot /></main>
      <AgentRawLog v-if="rawOpen" @close="rawOpen = false" />
    </div>
  </div>
</template>

<style scoped>
.agent-header-icon {
  height: 0.875rem;
  width: 0.875rem;
  flex: none;
}

.agent-app .agent-mall-link {
  border-color: #e8c8b6;
  color: var(--agent-signal-ink);
  background: var(--agent-orange-mist);
  font-weight: 600;
}

.agent-app .agent-mall-link:hover {
  border-color: var(--agent-signal);
  color: var(--agent-signal-ink);
  background: var(--agent-signal-wash);
}

@media (max-width: 480px) {
  .agent-app .agent-header {
    min-height: 54px;
    height: auto;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 8px;
    padding-block: 8px;
  }

  .agent-app .agent-header-center {
    min-width: 0;
    max-width: 100%;
    grid-column: 1 / -1;
    grid-row: 2;
    justify-self: start;
  }

  .agent-app .agent-badge {
    min-width: 0;
    padding-inline: 8px;
  }

  .agent-app .agent-badge-name {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .agent-app .agent-header-right {
    grid-column: 2;
    grid-row: 1;
  }

  .agent-app .agent-head-btn {
    min-height: 36px;
    padding-inline: 8px;
  }
}
</style>
