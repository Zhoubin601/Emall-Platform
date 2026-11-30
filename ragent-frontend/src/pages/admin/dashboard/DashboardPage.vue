<script setup lang="ts">
import { watchEffectWithCleanup } from '@/composables/component'
import { computed } from 'vue'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { AgentDashboard } from './AgentDashboard'
import { DashboardHeader, LoadingBlock, useDashboardData } from './DashboardCommon'
import { WorkflowDashboard } from './WorkflowDashboard'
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
        class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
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
      ><div role="status" aria-label="正在加载统计" class="space-y-4">
        <LoadingBlock className="h-[128px]" /><LoadingBlock className="h-[300px]" /></div></template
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
        <p class="!mt-2 text-xs text-[#98A2B3]">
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
