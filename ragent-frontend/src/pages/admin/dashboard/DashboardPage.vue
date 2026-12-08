<script setup lang="ts">
import { watchEffectWithCleanup } from '@/composables/component'
import { computed } from 'vue'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button.vue'
import { cn } from '@/lib/utils'
import AgentDashboard from './AgentDashboard.vue'
import { DashboardHeader, LoadingBlock, useDashboardData } from './DashboardCommon.vue'
import WorkflowDashboard from './WorkflowDashboard.vue'
const {
  engine,
  timeWindow,
  setTimeWindow,
  loading,
  error,
  lastUpdated,
  overview,
  performance,
  trends,
  refresh
} = useDashboardData()
const workflowPerformance = computed(() =>
  performance.value?.engine === 'workflow' ? performance.value : null
)
const agentPerformance = computed(() =>
  performance.value?.engine === 'agent' ? performance.value : null
)
watchEffectWithCleanup(
  () => {
    if (error.value) toast.error(error.value)
  },
  () => [error.value]
)
</script>

<template>
  <div :class="cn('admin-page dashboard-page', engine === 'agent' && 'dashboard-page--agent')">
    <DashboardHeader
      :engine="engine"
      :timeWindow="timeWindow"
      :lastUpdated="lastUpdated"
      :loading="loading"
      @refresh="() => void refresh()"
      @time-window-change="setTimeWindow"
    />

    <template v-if="error"
      ><div
        role="alert"
        class="dashboard-row"
      >
        <span
          >{{ error }}。{{
            overview ? '已显示可用的概览，趋势可稍后重试。' : '统计暂不可用，请刷新重试。'
          }}</span
        >
        <Button variant="ghost" size="sm" @click="() => void refresh()" :disabled="loading"
          >重新加载</Button
        >
      </div></template
    >

    <template v-if="loading && !overview"
      ><div role="status" aria-label="正在加载统计" class="dashboard-stack-2">
        <LoadingBlock className="dashboard-loading-block" /><LoadingBlock className="dashboard-loading-block-2" /></div></template
    ><template v-else
      ><template v-if="overview && engine">
        <template v-if="agentPerformance"
          ><AgentDashboard
            :overview="overview"
            :performance="agentPerformance"
            :trends="trends"
            :timeWindow="timeWindow"
            :loading="loading" /></template
        ><template v-else
          ><WorkflowDashboard
            :overview="overview"
            :performance="workflowPerformance"
            :trends="trends"
            :timeWindow="timeWindow"
            :lastUpdated="lastUpdated"
            :loading="loading"
        /></template>
        <!-- 页尾贴着最后一段走：它是这一页的限定语，不是新的一段内容，段间距会让它读成孤立的一条 -->
        <p class="dashboard-text">
          仅统计当前 {{ engine === 'agent' ? 'Agent' : 'Workflow' }} 引擎产生的记录{{
            engine === 'workflow'
            ? '；消息含用户与助手记录，活跃会话消息均值 = 窗口内消息数 ÷ 窗口内有消息的会话数'
            : ''
          }}。
        </p>
      </template></template
    >
  </div>
</template>

<style scoped>
:where(.dashboard-row):is(.dashboard-row) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border-radius: 0.75rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(253 230 138 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 251 235 / var(--tw-bg-opacity, 1));
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(146 64 14 / var(--tw-text-opacity, 1));
}

:where(.dashboard-stack-2):is(.dashboard-stack-2) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:where(.dashboard-loading-block):is(.dashboard-loading-block) {
  height: 128px;
}

:where(.dashboard-loading-block-2):is(.dashboard-loading-block-2) {
  height: 300px;
}

:where(.dashboard-text):is(.dashboard-text) {
  margin-top: 0.5rem !important;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}
</style>
