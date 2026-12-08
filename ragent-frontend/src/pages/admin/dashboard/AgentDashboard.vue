<script setup lang="ts">
defineOptions({
  name: 'AgentDashboard',
  inheritAttrs: false
})
import { computed, createVNode } from 'vue'
/**
 * Agent 分支的整页正文：KPI 带 + 两层等高分栏。
 * 排布与 Workflow 分支零重叠——这一页的栅格断点、纵向余量分配全挂在 globals.css 的
 * dashboard-page--agent 下，按内容列宽断而不是按视口断，那边一条规则也落不到 Workflow 上
 */
import { ShieldCheck, Sparkles } from 'lucide-vue-next'
import { cn } from '@/lib/utils'
import type { AgentDashboardPerformance, DashboardOverview } from '@/services/dashboardService'
import {
  AgentConfirmations,
  AgentMemoryContext,
  AgentRunHealth,
  AgentToolAnalysis
} from './AgentDashboardSections.vue'
import {
  KpiBand,
  TrafficCard,
  WINDOW_LABEL_MAP,
  baseKpiItems,
  formatNumber,
  formatPercent,
  toChange,
  type DashboardTimeWindow,
  type DashboardTrendBundle,
  type KPICardProps
} from './DashboardCommon.vue'

// ==========================================================================
// KPI Cards
// ==========================================================================

/**
 * 后两格：助手回复与工具成功率。前两格与 Workflow 分支同源，从 baseKpiItems 接过来
 */
const agentKpiItems = (
  overview: DashboardOverview | null,
  performance: AgentDashboardPerformance
): KPICardProps[] => {
  const toolSuccess =
    performance.tools.total > 0 ? (performance.tools.done / performance.tools.total) * 100 : null
  return [
    ...baseKpiItems(overview),
    {
      value: formatNumber(performance.replies.total),
      label: '助手回复',
      // 环比与前两格同一个口径（本周期 - 上周期 ÷ 上周期），上周期没有回复时后端返 null，这格就只剩从属读数
      change: toChange(performance.replies.deltaPct),
      upIsGood: true,
      icon: createVNode(
        Sparkles,
        {
          class: 'agent-dashboard-sparkles'
        },
        null
      ),
      sub: `${formatNumber(performance.replies.withBlocks)} 条有轨迹`
    },
    {
      value: formatPercent(toolSuccess) === '-' ? null : formatPercent(toolSuccess),
      label: '工具成功率',
      upIsGood: true,
      // 这一格读的是"成不成"而不是"用了什么工具"，盾牌比扳手更贴那层语义，也与绿色片对得上
      icon: createVNode(
        ShieldCheck,
        {
          class: 'agent-dashboard-sparkles'
        },
        null
      ),
      chipTone: 'good',
      // 没有轨迹时不能写「失败 0 次」：那是在断言零失败，而实际只是没记录可查
      sub:
        performance.tools.total > 0 ? `失败 ${formatNumber(performance.tools.failed)} 次` : '暂无工具轨迹'
    }
  ]
}

// ==========================================================================
// Agent Dashboard
// ==========================================================================

/**
 * 两层分栏共用同一个类。列定义、右列的 360px 硬下限与 1.55 : 1 的比例
 * 都在 globals.css 的 dashboard-split 里，那边按内容列宽断而不是按视口断
 */
const SPLIT_COLS = 'dashboard-split'
const componentProps = defineProps<{
  overview: DashboardOverview
  performance: AgentDashboardPerformance
  trends: DashboardTrendBundle
  timeWindow: DashboardTimeWindow
  loading?: boolean
}>()
// 四张卡各自的弹框都要复述这个范围，统一从这一处取，两边不会说出两个窗口
const windowLabel = computed(() => WINDOW_LABEL_MAP[componentProps.timeWindow])
</script>

<template>
  <div :class="cn('dashboard-stack agent-dashboard-stack', componentProps.loading && 'agent-dashboard-section')">
    <KpiBand
      :items="agentKpiItems(componentProps.overview, componentProps.performance)"
      className="dashboard-kpi-grid"
    />
    <div :class="cn('agent-dashboard-grid', SPLIT_COLS, 'dashboard-split--trend')">
      <TrafficCard
        :trends="componentProps.trends"
        :overview="componentProps.overview"
        :timeWindow="componentProps.timeWindow"
        :loading="componentProps.loading"
        :plotFill="true"
      />
      <AgentRunHealth :data="componentProps.performance" :windowLabel="windowLabel" />
    </div>
    <div :class="cn('agent-dashboard-grid', SPLIT_COLS, 'dashboard-split--tools')">
      <div class="agent-dashboard-section-2">
        <AgentToolAnalysis
          className="dashboard-split-fill"
          :data="componentProps.performance"
          :windowLabel="windowLabel"
        />
      </div>
      <div class="agent-dashboard-stack-2">
        <AgentConfirmations
          className="dashboard-split-item"
          :data="componentProps.performance"
          :windowLabel="windowLabel"
        />
        <AgentMemoryContext
          className="dashboard-split-item"
          :data="componentProps.performance"
          :windowLabel="windowLabel"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
:where(.agent-dashboard-sparkles):is(.agent-dashboard-sparkles) {
  height: 18px;
  width: 18px;
}

:where(.agent-dashboard-stack):is(.agent-dashboard-stack) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.75rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.75rem * var(--tw-space-y-reverse));
}

:where(.agent-dashboard-section):is(.agent-dashboard-section) {
  opacity: 0.6;
  transition-property: opacity;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.agent-dashboard-grid):is(.agent-dashboard-grid) {
  display: grid;
  column-gap: 1rem;
  row-gap: 0.75rem;
}

:where(.agent-dashboard-section-2):is(.agent-dashboard-section-2) {
  min-width: 0px;
}

:where(.agent-dashboard-stack-2):is(.agent-dashboard-stack-2) {
  display: flex;
  min-width: 0px;
  flex-direction: column;
  gap: 0.75rem;
}
</style>
