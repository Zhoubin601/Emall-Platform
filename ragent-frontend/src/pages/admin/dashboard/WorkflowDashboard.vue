<script setup lang="ts">
defineOptions({
  name: 'WorkflowDashboard',
  inheritAttrs: false
})
import type { LucideIcon } from 'lucide-vue-next'
import { defineComponent, computed, createVNode, createTextVNode } from 'vue'
import { AlertCircle, Clock, Info, Lightbulb, Sparkles, Timer, Wrench } from 'lucide-vue-next'
import { DashCard, Hint } from './DashboardCard.vue'
import {
  SimpleLineChart,
  type ChartThreshold,
  type ChartXAxisMode,
  type ChartYAxisType,
  type TrendSeries
} from './SimpleLineChart.vue'
import { cn } from '@/lib/utils'
import type {
  DashboardOverview,
  DashboardTrends,
  WorkflowDashboardPerformance
} from '@/services/dashboardService'
import {
  KpiBand,
  LoadingBlock,
  TrafficCard,
  WINDOW_LABEL_MAP,
  baseKpiItems,
  formatNumber,
  formatPercent,
  mapSeries,
  toChange,
  type DashboardTimeWindow,
  type DashboardTrendBundle,
  type KPICardProps
} from './DashboardCommon.vue'

// ==========================================================================
// Types
// ==========================================================================

type HealthStatus = 'healthy' | 'attention' | 'critical' | 'unknown'
type MetricTone = 'good' | 'warning' | 'bad'
type MetricStatusView = {
  success: MetricTone
  latency: MetricTone
  error: MetricTone
  noDoc: MetricTone
}
type InsightCardData = {
  type: 'anomaly' | 'trend' | 'recommendation'
  severity: 'info' | 'warning' | 'critical'
  title: string
  metric: string
  change: string
  context: string
  action?: string
}

// ==========================================================================
// Constants
// ==========================================================================

const DASHBOARD_THRESHOLDS = {
  latency: {
    good: 10000,
    warning: 15000
  },
  successRate: {
    good: 99,
    warning: 95
  },
  errorRate: {
    good: 1,
    warning: 5
  },
  noDocRate: {
    good: 10,
    warning: 30
  }
} as const

// ==========================================================================
// Utils
// ==========================================================================

const getMetricStatus = (
  metric: 'latency' | 'successRate' | 'errorRate' | 'noDocRate',
  value?: number | null
): MetricTone => {
  if (value === null || value === undefined) return 'warning'
  if (metric === 'latency') {
    if (value < DASHBOARD_THRESHOLDS.latency.good) return 'good'
    if (value < DASHBOARD_THRESHOLDS.latency.warning) return 'warning'
    return 'bad'
  }
  if (metric === 'successRate') {
    if (value >= DASHBOARD_THRESHOLDS.successRate.good) return 'good'
    if (value >= DASHBOARD_THRESHOLDS.successRate.warning) return 'warning'
    return 'bad'
  }
  if (metric === 'errorRate') {
    if (value <= DASHBOARD_THRESHOLDS.errorRate.good) return 'good'
    if (value <= DASHBOARD_THRESHOLDS.errorRate.warning) return 'warning'
    return 'bad'
  }
  if (value <= DASHBOARD_THRESHOLDS.noDocRate.good) return 'good'
  if (value <= DASHBOARD_THRESHOLDS.noDocRate.warning) return 'warning'
  return 'bad'
}
const getHealthStatus = (
  performance?: {
    successRate?: number | null
    errorRate?: number | null
    noDocRate?: number | null
  } | null,
  windowMessages?: number
): HealthStatus => {
  if (!performance || !windowMessages) return 'unknown'
  if ((performance.errorRate ?? 0) > DASHBOARD_THRESHOLDS.errorRate.warning) return 'critical'
  if ((performance.successRate ?? 0) < DASHBOARD_THRESHOLDS.successRate.warning) return 'critical'
  if ((performance.noDocRate ?? 0) > 20) return 'attention'
  return 'healthy'
}
const getLatencyStatus = (value?: number | null): MetricTone => {
  if (value === null || value === undefined) return 'warning'
  if (value <= DASHBOARD_THRESHOLDS.latency.good) return 'good'
  if (value <= DASHBOARD_THRESHOLDS.latency.warning) return 'warning'
  return 'bad'
}
const formatTime = (timestamp: number | null) => {
  if (!timestamp) return '-'
  return new Date(timestamp).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  })
}
const formatDuration = (value?: number | null) => {
  if (value === null || value === undefined) return '-'
  if (value < 1000) return `${Math.round(value)}ms`
  return `${(value / 1000).toFixed(2)}s`
}
const clampPercent = (value?: number | null) => {
  if (value === null || value === undefined || Number.isNaN(value)) return 0
  return Math.max(0, Math.min(100, value))
}
const formatRatio = (value?: number | null) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return '-'
  return value.toFixed(2)
}

// ==========================================================================
// Hooks
// ==========================================================================

const useHealthStatus = (
  performance: WorkflowDashboardPerformance | null,
  overview: DashboardOverview | null
) => {
  const windowMessages = overview?.kpis?.messages24h?.value
  const health = performance?.sampleCount ? getHealthStatus(performance, windowMessages) : 'unknown'
  const metricStatus: MetricStatusView = {
    success: getMetricStatus('successRate', performance?.successRate),
    latency: getMetricStatus('latency', performance?.avgLatencyMs),
    error: getMetricStatus('errorRate', performance?.errorRate),
    noDoc: getMetricStatus('noDocRate', performance?.noDocRate)
  }
  return {
    health,
    metricStatus
  }
}

// ==========================================================================
// KPI Cards
// ==========================================================================

/**
 * 后两格：消息数与链路成功率。前两格与 Agent 分支同源，从 baseKpiItems 接过来
 */
const workflowKpiItems = (
  overview: DashboardOverview | null,
  performance: WorkflowDashboardPerformance | null
): KPICardProps[] => [
  ...baseKpiItems(overview),
  {
    value: formatNumber(overview?.kpis.messages24h.value),
    label: '消息数',
    change: toChange(overview?.kpis.messages24h.deltaPct),
    upIsGood: true,
    icon: createVNode(
      Sparkles,
      {
        class: 'workflow-dashboard-sparkles'
      },
      null
    )
  },
  {
    value: performance?.sampleCount ? formatPercent(performance.successRate) : null,
    label: '链路成功率',
    upIsGood: true,
    icon: createVNode(
      Wrench,
      {
        class: 'workflow-dashboard-sparkles'
      },
      null
    ),
    sub: performance?.sampleCount ? `错误率 ${formatPercent(performance.errorRate)}` : '暂无追踪样本'
  }
]

// ==========================================================================
// Trend Charts
// ==========================================================================

const mapQualitySeries = (trend: DashboardTrends | null): TrendSeries[] => {
  if (!trend?.series?.length) return []
  return trend.series.map((s) => ({
    name: s.name,
    data: s.data,
    tone: s.name.includes('错误') ? 'danger' : 'secondary'
  }))
}

/**
 * 趋势区的单张图。三张同规格并排，靠统一的内边距、轴样式与图高互相可比，
 * 而不是各自撑成不同高度——所以口径走标题旁的 ⓘ，不再在标题下压一行小字把图挤矮。
 */
const TrendChartItem = defineComponent(
  (componentProps: {
    title: string
    series: TrendSeries[]
    thresholds?: ChartThreshold[]
    xAxisMode: ChartXAxisMode
    yAxisType?: ChartYAxisType
    hint?: string
    loading?: boolean
  }) => {
    return () => {
      if (componentProps.loading) {
        return createVNode(
          DashCard,
          {
            className: 'workflow-dashboard-dash-card'
          },
          {
            default: () => [
              createVNode(
                LoadingBlock,
                {
                  className: 'workflow-dashboard-loading-block'
                },
                null
              ),
              createVNode(
                LoadingBlock,
                {
                  className: 'workflow-dashboard-loading-block-2'
                },
                null
              )
            ]
          }
        )
      }
      return createVNode(
        DashCard,
        {
          className: 'workflow-dashboard-dash-card'
        },
        {
          default: () => [
            createVNode(
              'div',
              {
                class: 'workflow-dashboard-row'
              },
              [
                componentProps.title,
                componentProps.hint &&
                  createVNode(Hint, null, {
                    default: () => [componentProps.hint]
                  })
              ]
            ),
            createVNode(
              'div',
              {
                class: 'workflow-dashboard-section'
              },
              [
                createVNode(
                  SimpleLineChart,
                  {
                    series: componentProps.series,
                    xAxisMode: componentProps.xAxisMode,
                    yAxisType: componentProps.yAxisType === undefined ? 'number' : componentProps.yAxisType,
                    thresholds: componentProps.thresholds === undefined ? [] : componentProps.thresholds,
                    height: 118,
                    theme: 'light',
                    yAxisTickCount: 3
                  },
                  null
                )
              ]
            )
          ]
        }
      )
    }
  },
  {
    name: 'TrendChartItem',
    inheritAttrs: false,
    props: ['title', 'series', 'thresholds', 'xAxisMode', 'yAxisType', 'hint', 'loading']
  }
)

/**
 * 趋势区只服务 Workflow 分支。Agent 分支的三张趋势图（新建会话/工具调用/回复状态）本轮整段删除：
 * 它们读的是 KPI 带与流量卡已经给过的同一批量，同一页里对两次相同的数只会拉长下拉距离。
 */
const TrendSection = defineComponent(
  (componentProps: {
    trends: DashboardTrendBundle
    timeWindow: DashboardTimeWindow
    loading?: boolean
  }) => {
    const xAxisMode = computed(() => (componentProps.timeWindow === '24h' ? 'hour' : 'date'))

    // 响应时间沿用改造前的琥珀：它只出现在 Workflow 分支，这轮动的是排布不是那条线的配色
    const latencySeries = computed(() => mapSeries(componentProps.trends.latency, 'warning'))
    const qualitySeries = computed(() => mapQualitySeries(componentProps.trends.quality))

    /*
     * 段头不套卡：它是这一段的标题而不是一块内容，给它描边会让下面两张图读成"卡里的卡"。
     * 层级由字号与间距拉开
     */
    return () => {
      return createVNode(
        'section',
        {
          class: 'workflow-dashboard-section-2'
        },
        [
          createVNode('div', null, [
            createVNode(
              'h2',
              {
                class: 'workflow-dashboard-heading'
              },
              [createTextVNode('趋势分析')]
            ),
            createVNode(
              'p',
              {
                class: 'workflow-dashboard-text'
              },
              [createTextVNode('观察响应时间与质量指标随时间的变化')]
            )
          ]),
          createVNode(
            'div',
            {
              class: 'workflow-dashboard-grid'
            },
            [
              createVNode(
                TrendChartItem,
                {
                  title: '响应时间趋势',
                  series: latencySeries.value,
                  xAxisMode: xAxisMode.value,
                  yAxisType: 'duration',
                  hint: '单位：毫秒。',
                  loading: componentProps.loading,
                  thresholds: [
                    {
                      value: DASHBOARD_THRESHOLDS.latency.good,
                      label: '良好 ≤10s',
                      tone: 'info'
                    },
                    {
                      value: DASHBOARD_THRESHOLDS.latency.warning,
                      label: '警告 >15s',
                      tone: 'critical'
                    }
                  ]
                },
                null
              ),
              createVNode(
                TrendChartItem,
                {
                  title: '质量趋势',
                  series: qualitySeries.value,
                  xAxisMode: xAxisMode.value,
                  yAxisType: 'percent',
                  hint: '单位：%。',
                  loading: componentProps.loading,
                  thresholds: [
                    {
                      value: DASHBOARD_THRESHOLDS.errorRate.warning,
                      label: '错误警告',
                      tone: 'warning'
                    },
                    {
                      value: DASHBOARD_THRESHOLDS.noDocRate.warning,
                      label: '无知识警告',
                      tone: 'critical'
                    }
                  ]
                },
                null
              )
            ]
          )
        ]
      )
    }
  },
  {
    name: 'TrendSection',
    inheritAttrs: false,
    props: ['trends', 'timeWindow', 'loading']
  }
)

// ==========================================================================
// AI Performance
// ==========================================================================

const HEALTH_CONFIG: Record<
  HealthStatus,
  {
    className: string
    label: string
  }
> = {
  healthy: {
    className: 'workflow-health-healthy',
    label: '运行正常'
  },
  attention: {
    className: 'workflow-health-attention',
    label: '需要关注'
  },
  critical: {
    className: 'workflow-health-critical',
    label: '风险偏高'
  },
  unknown: {
    className: 'workflow-health-unknown',
    label: '暂无数据'
  }
}
const STATUS_COLOR: Record<MetricTone, string> = {
  good: '#10B981',
  warning: '#F59E0B',
  bad: '#EF4444'
}
const QUALITY_SNAPSHOT_META = [
  {
    label: '错误率',
    toneClass: 'workflow-dashboard-appearance',
    valueClass: 'workflow-dashboard-appearance-2',
    target: '阈值 ≤5%'
  },
  {
    label: '无知识率',
    toneClass: 'workflow-dashboard-appearance-3',
    valueClass: 'workflow-dashboard-appearance-4',
    target: '阈值 ≤20%'
  },
  {
    label: '慢响应率（>20s）',
    toneClass: 'workflow-dashboard-appearance-5',
    valueClass: 'workflow-dashboard-appearance-6',
    target: '阈值 ≤20%'
  }
] as const
const MetricRow = defineComponent(
  (componentProps: { icon: LucideIcon; label: string; value: string; status: MetricTone }) => {
    return () => {
      return createVNode(
        'div',
        {
          class: 'workflow-dashboard-section-3'
        },
        [
          createVNode(
            'span',
            {
              class: 'workflow-dashboard-label'
            },
            [
              createVNode(
                componentProps.icon,
                {
                  class: 'workflow-dashboard-metric-row'
                },
                null
              ),
              componentProps.label
            ]
          ),
          createVNode(
            'span',
            {
              class: 'workflow-dashboard-label-2',
              style: {
                color: componentProps.value === '—' ? '#94a3b8' : STATUS_COLOR[componentProps.status]
              }
            },
            [componentProps.value]
          )
        ]
      )
    }
  },
  {
    name: 'MetricRow',
    inheritAttrs: false,
    props: ['icon', 'label', 'value', 'status']
  }
)
const QualitySnapshot = defineComponent(
  (componentProps: { performance: WorkflowDashboardPerformance | null; windowLabel: string }) => {
    const items = computed(() => [
      {
        ...QUALITY_SNAPSHOT_META[0],
        value: componentProps.performance?.errorRate
      },
      {
        ...QUALITY_SNAPSHOT_META[1],
        value: componentProps.performance?.noDocRate
      },
      {
        ...QUALITY_SNAPSHOT_META[2],
        value: componentProps.performance?.slowRate
      }
    ])
    return () => {
      return createVNode(
        'div',
        {
          class: 'workflow-dashboard-section-4'
        },
        [
          createVNode(
            'div',
            {
              class: 'workflow-dashboard-section-5'
            },
            [
              createVNode(
                'p',
                {
                  class: 'workflow-dashboard-text-2'
                },
                [createTextVNode('质量快照（柱状）')]
              ),
              createVNode(
                'span',
                {
                  class: 'workflow-dashboard-label-3'
                },
                [componentProps.windowLabel]
              )
            ]
          ),
          createVNode(
            'div',
            {
              class: 'workflow-dashboard-grid-2'
            },
            [
              items.value.map((item) => {
                const hasValue = item.value !== null && item.value !== undefined
                const normalized = clampPercent(item.value)
                const barHeight = `${Math.max(normalized, hasValue ? 4 : 0)}%`
                return createVNode(
                  'div',
                  {
                    key: item.label,
                    class: 'workflow-dashboard-stack'
                  },
                  [
                    createVNode(
                      'div',
                      {
                        class: 'workflow-dashboard-section-6'
                      },
                      [
                        createVNode(
                          'div',
                          {
                            class: cn('workflow-dashboard-section-7', item.toneClass),
                            style: {
                              height: barHeight
                            }
                          },
                          null
                        )
                      ]
                    ),
                    createVNode(
                      'div',
                      {
                        class: cn('workflow-dashboard-section-8', item.valueClass)
                      },
                      [formatPercent(item.value)]
                    ),
                    createVNode(
                      'div',
                      {
                        class: 'workflow-dashboard-section-9'
                      },
                      [item.label]
                    ),
                    createVNode(
                      'div',
                      {
                        class: 'workflow-dashboard-section-10'
                      },
                      [item.target]
                    )
                  ]
                )
              })
            ]
          )
        ]
      )
    }
  },
  {
    name: 'QualitySnapshot',
    inheritAttrs: false,
    props: ['performance', 'windowLabel']
  }
)
const EfficiencySnapshot = defineComponent(
  (componentProps: { overview: DashboardOverview | null; windowLabel: string }) => {
    const activeUsers = computed(() => componentProps.overview?.kpis.activeUsers.value ?? 0)
    const sessions = computed(() => componentProps.overview?.kpis.activeSessions.value ?? 0)
    const messages = computed(() => componentProps.overview?.kpis.messages24h.value ?? 0)
    const metrics = computed(() => [
      {
        label: '人均会话',
        value: activeUsers.value > 0 ? sessions.value / activeUsers.value : null,
        unit: '次/人'
      },
      {
        label: '单会话消息',
        value: sessions.value > 0 ? messages.value / sessions.value : null,
        unit: '条/会话'
      },
      {
        label: '人均消息',
        value: activeUsers.value > 0 ? messages.value / activeUsers.value : null,
        unit: '条/人'
      }
    ])
    return () => {
      return createVNode(
        'div',
        {
          class: 'workflow-dashboard-section-4'
        },
        [
          createVNode(
            'div',
            {
              class: 'workflow-dashboard-section-11'
            },
            [
              createVNode(
                'p',
                {
                  class: 'workflow-dashboard-text-2'
                },
                [createTextVNode('运营效率')]
              ),
              createVNode(
                'span',
                {
                  class: 'workflow-dashboard-label-3'
                },
                [componentProps.windowLabel]
              )
            ]
          ),
          createVNode(
            'div',
            {
              class: 'workflow-dashboard-section-12'
            },
            [
              metrics.value.map((metric) => {
                const valueText =
                  metric.value === null ? '-' : `${formatRatio(metric.value)} ${metric.unit}`
                return createVNode(
                  'div',
                  {
                    key: metric.label,
                    class: 'workflow-dashboard-section-13'
                  },
                  [
                    createVNode(
                      'span',
                      {
                        class: 'workflow-dashboard-label-4'
                      },
                      [metric.label]
                    ),
                    createVNode(
                      'span',
                      {
                        class: 'workflow-dashboard-label-5'
                      },
                      [valueText]
                    )
                  ]
                )
              })
            ]
          )
        ]
      )
    }
  },
  {
    name: 'EfficiencySnapshot',
    inheritAttrs: false,
    props: ['overview', 'windowLabel']
  }
)
const AIPerformanceCard = defineComponent(
  (componentProps: {
    performance: WorkflowDashboardPerformance | null
    metricStatus: MetricStatusView
    health: HealthStatus
    overview: DashboardOverview | null
    timeWindowLabel: string
    className?: string
  }) => {
    const healthCfg = computed(() => HEALTH_CONFIG[componentProps.health])
    const hasSamples = computed(() => (componentProps.performance?.sampleCount ?? 0) > 0)
    const successRate = computed(() =>
      hasSamples.value ? (componentProps.performance?.successRate ?? 0) : 0
    )
    const ringColor = computed(() =>
      !hasSamples.value
        ? '#94a3b8'
        : successRate.value >= 95
          ? '#10B981'
          : successRate.value >= 85
            ? '#F59E0B'
            : '#EF4444'
    )
    const p95LatencyStatus = computed(() => getLatencyStatus(componentProps.performance?.p95LatencyMs))
    const radius = 50
    const circumference = 2 * Math.PI * radius
    const progress = computed(() => (Math.min(successRate.value, 100) / 100) * circumference)
    return () => {
      return createVNode(
        DashCard,
        {
          className: cn('workflow-dashboard-dash-card-2', componentProps.className)
        },
        {
          default: () => [
            createVNode(
              'div',
              {
                class: 'workflow-dashboard-section-14'
              },
              [
                createVNode(
                  'h3',
                  {
                    class: 'workflow-dashboard-heading-2'
                  },
                  [createTextVNode('AI 性能')]
                ),
                createVNode(
                  'span',
                  {
                    class: cn(
                      'workflow-dashboard-label-6',
                      healthCfg.value.className
                    )
                  },
                  [healthCfg.value.label]
                )
              ]
            ),
            createVNode(
              'div',
              {
                class: 'workflow-dashboard-section-15'
              },
              [
                createVNode(
                  'div',
                  {
                    class: 'workflow-dashboard-section-16'
                  },
                  [
                    createVNode(
                      'svg',
                      {
                        class: 'workflow-dashboard-svg',
                        viewBox: '0 0 120 120',
                        width: '120',
                        height: '120'
                      },
                      [
                        createVNode(
                          'circle',
                          {
                            cx: '60',
                            cy: '60',
                            r: radius,
                            fill: 'none',
                            stroke: '#F1F5F9',
                            'stroke-width': 8
                          },
                          null
                        ),
                        createVNode(
                          'circle',
                          {
                            cx: '60',
                            cy: '60',
                            r: radius,
                            fill: 'none',
                            stroke: ringColor.value,
                            'stroke-width': 8,
                            'stroke-linecap': 'round',
                            'stroke-dasharray': circumference,
                            'stroke-dashoffset': circumference - progress.value,
                            class: 'workflow-dashboard-circle'
                          },
                          null
                        )
                      ]
                    ),
                    createVNode(
                      'div',
                      {
                        class: 'workflow-dashboard-stack-2'
                      },
                      [
                        createVNode(
                          'span',
                          {
                            class: 'workflow-dashboard-label-7',
                            style: {
                              color: ringColor.value
                            }
                          },
                          [hasSamples.value ? formatPercent(successRate.value) : '—']
                        ),
                        createVNode(
                          'span',
                          {
                            class: 'workflow-dashboard-label-8'
                          },
                          [hasSamples.value ? '成功率' : '暂无追踪样本']
                        )
                      ]
                    )
                  ]
                )
              ]
            ),
            createVNode(
              'div',
              {
                class: 'workflow-dashboard-section-12'
              },
              [
                createVNode(
                  MetricRow,
                  {
                    icon: Timer,
                    label: '平均响应',
                    value: componentProps.performance?.avgLatencyMs
                      ? formatDuration(componentProps.performance.avgLatencyMs)
                      : '—',
                    status: componentProps.metricStatus.latency
                  },
                  null
                ),
                createVNode(
                  MetricRow,
                  {
                    icon: Clock,
                    label: 'P95 响应',
                    value: componentProps.performance?.p95LatencyMs
                      ? formatDuration(componentProps.performance.p95LatencyMs)
                      : '—',
                    status: p95LatencyStatus.value
                  },
                  null
                )
              ]
            ),
            createVNode(
              QualitySnapshot,
              {
                performance: hasSamples.value ? componentProps.performance : null,
                windowLabel: componentProps.timeWindowLabel
              },
              null
            ),
            createVNode(
              EfficiencySnapshot,
              {
                overview: componentProps.overview,
                windowLabel: componentProps.timeWindowLabel
              },
              null
            )
          ]
        }
      )
    }
  },
  {
    name: 'AIPerformanceCard',
    inheritAttrs: false,
    props: ['performance', 'metricStatus', 'health', 'overview', 'timeWindowLabel', 'className']
  }
)

// ==========================================================================
// Insights
// ==========================================================================

const TYPE_LABEL: Record<InsightCardData['type'], string> = {
  anomaly: '异常',
  trend: '趋势',
  recommendation: '建议'
}
const TYPE_ICON: Record<InsightCardData['type'], typeof Info> = {
  anomaly: AlertCircle,
  trend: Info,
  recommendation: Lightbulb
}
const TYPE_STYLE: Record<InsightCardData['type'], string> = {
  anomaly: 'workflow-dashboard-anomaly',
  trend: 'workflow-dashboard-trend',
  recommendation: 'workflow-dashboard-recommendation'
}

/**
 * 洞察条横着排，所以内容压到四行以内：类型片与标题同行，取数时刻挪进卡头。
 * 三条给的本来就是同一个时刻，逐条重复三遍等于在同一件事上花三份高度
 */
const InsightCard = defineComponent(
  (componentProps: { item: InsightCardData }) => {
    const Icon = computed(() => TYPE_ICON[componentProps.item.type])
    return () => {
      return createVNode(
        'div',
        {
          class: 'workflow-dashboard-section-17'
        },
        [
          createVNode(
            'div',
            {
              class: 'workflow-dashboard-row-2'
            },
            [
              createVNode(
                'span',
                {
                  class: cn(
                    'workflow-dashboard-label-9',
                    TYPE_STYLE[componentProps.item.type]
                  )
                },
                [
                  createVNode(
                    Icon.value,
                    {
                      class: 'workflow-dashboard-insight-card'
                    },
                    null
                  ),
                  TYPE_LABEL[componentProps.item.type]
                ]
              ),
              createVNode(
                'p',
                {
                  class: 'workflow-dashboard-text-3'
                },
                [componentProps.item.title]
              )
            ]
          ),
          createVNode(
            'p',
            {
              class: 'workflow-dashboard-text-4'
            },
            [componentProps.item.metric, createTextVNode(': '), componentProps.item.change]
          ),
          createVNode(
            'p',
            {
              class: 'workflow-dashboard-label-8'
            },
            [createTextVNode('归因：'), componentProps.item.context]
          ),
          componentProps.item.action &&
            createVNode(
              'p',
              {
                class: 'workflow-dashboard-text-5'
              },
              [createTextVNode('建议：'), componentProps.item.action]
            )
        ]
      )
    }
  },
  {
    name: 'InsightCard',
    inheritAttrs: false,
    props: ['item']
  }
)
const buildInsightList = (
  performance: WorkflowDashboardPerformance | null,
  timeWindowLabel: string,
  overview: DashboardOverview | null
): InsightCardData[] => {
  const windowMessages = overview?.kpis?.messages24h?.value
  if (!performance || !windowMessages) {
    return [
      {
        type: 'trend',
        severity: 'info',
        title: '暂无会话数据',
        metric: 'Dashboard',
        change: timeWindowLabel,
        context: '当前窗口内暂无消息记录，各项指标将在会话产生后自动更新'
      }
    ]
  }
  if (!performance.sampleCount) {
    return [
      {
        type: 'trend',
        severity: 'info',
        title: '暂无追踪样本',
        metric: '运行质量',
        change: timeWindowLabel,
        context: '已有消息记录，但该窗口内没有可用的链路追踪样本，暂不评估运行质量'
      }
    ]
  }
  const items: InsightCardData[] = []
  if (performance.errorRate > 5 || performance.successRate < 95) {
    items.push({
      type: 'anomaly',
      severity: 'critical',
      title: '链路稳定性触发告警',
      metric: '成功率/错误率',
      change: `${performance.successRate.toFixed(1)}% / ${performance.errorRate.toFixed(1)}%`,
      context: '成功率低于 95% 或错误率高于 5%',
      action: '优先查看失败请求分布与超时节点'
    })
  } else {
    items.push({
      type: 'trend',
      severity: 'info',
      title: '系统可用性稳定',
      metric: '成功率',
      change: `${performance.successRate.toFixed(1)}%`,
      context: '当前窗口整体可用性处于健康区间'
    })
  }
  if (performance.noDocRate > 20) {
    items.push({
      type: 'recommendation',
      severity: 'warning',
      title: '召回质量需优化',
      metric: '无知识率',
      change: `${performance.noDocRate.toFixed(1)}%`,
      context: '无知识率超过 20%，用户命中体验存在风险',
      action: '优化索引覆盖率与检索重排策略'
    })
  }
  if (performance.avgLatencyMs > 15000) {
    items.push({
      type: 'recommendation',
      severity: 'warning',
      title: '响应性能需要关注',
      metric: '平均响应时间',
      change: `${(performance.avgLatencyMs / 1000).toFixed(2)}s`,
      context: '平均延迟高于 15s，影响交互体验',
      action: '排查慢节点与模型并发配置'
    })
  }
  if (items.length < 3) {
    items.push({
      type: 'recommendation',
      severity: 'info',
      title: '继续保持当前策略',
      metric: '运营状态',
      change: timeWindowLabel,
      context: '当前窗口内未发现显著异常趋势'
    })
  }
  return items.slice(0, 3)
}

/**
 * 有几条就分几列：一条时铺满整行（"暂无数据"那句最长，分栏会把它折成两行），
 * 两条三条各占一半、三分之一。条数变化不再改变卡片高度，它始终是一行
 */
const INSIGHT_COLS: Record<number, string> = {
  1: '',
  2: 'workflow-insights-pair',
  3: 'workflow-insights-trio'
}

/**
 * 运营洞察落在左列末尾、趋势区下方。它不锁高度，也不套滚动壳：
 * 一行放得下全部条目，卡片高度由内容定，剩余高由右侧的 AI 性能卡去补齐
 */
const InsightSection = defineComponent(
  (componentProps: {
    performance: WorkflowDashboardPerformance | null
    overview: DashboardOverview | null
    timeWindowLabel: string
    timestamp: number | null
    className?: string
  }) => {
    const items = computed(() =>
      buildInsightList(componentProps.performance, componentProps.timeWindowLabel, componentProps.overview)
    )
    return () => {
      return createVNode(
        DashCard,
        {
          className: cn('workflow-dashboard-dash-card-2', componentProps.className)
        },
        {
          default: () => [
            createVNode(
              'div',
              {
                class: 'workflow-dashboard-row-3'
              },
              [
                createVNode(
                  'h3',
                  {
                    class: 'workflow-dashboard-heading'
                  },
                  [createTextVNode('运营洞察')]
                ),
                createVNode(
                  'span',
                  {
                    class: 'workflow-dashboard-label-10'
                  },
                  [formatTime(componentProps.timestamp)]
                )
              ]
            ),
            createVNode(
              'div',
              {
                class: cn('workflow-dashboard-grid-3', INSIGHT_COLS[items.value.length])
              },
              [
                items.value.map((item, i) =>
                  createVNode(
                    InsightCard,
                    {
                      key: `${item.title}-${i}`,
                      item: item
                    },
                    null
                  )
                )
              ]
            )
          ]
        }
      )
    }
  },
  {
    name: 'InsightSection',
    inheritAttrs: false,
    props: ['performance', 'overview', 'timeWindowLabel', 'timestamp', 'className']
  }
)

// ==========================================================================
// Workflow Dashboard
// ==========================================================================

/**
 * 洞察卡进左列后左列比右列高一截，两列靠栅格默认的 stretch 拉齐，
 * 余量由 AI 性能卡的环区吃掉——不能用 xl:items-start，它把矮的一列留在原地，底下空出约 149px 的洞
 */
const componentProps = defineProps<{
  overview: DashboardOverview
  performance: WorkflowDashboardPerformance | null
  trends: DashboardTrendBundle
  timeWindow: DashboardTimeWindow
  lastUpdated: number | null
  loading?: boolean
}>()
const _derived = computed(() => useHealthStatus(componentProps.performance, componentProps.overview))
const windowLabel = computed(() => WINDOW_LABEL_MAP[componentProps.timeWindow])
</script>

<template>
  <div class="workflow-dashboard-root" :class="cn('workflow-dashboard-stack-3', componentProps.loading && 'workflow-dashboard-section-18')">
    <KpiBand
      :items="workflowKpiItems(componentProps.overview, componentProps.performance)"
      className="workflow-dashboard-kpi-band"
    />
    <div class="workflow-dashboard-grid-4">
      <div class="workflow-dashboard-stack-4">
        <TrafficCard
          :trends="componentProps.trends"
          :overview="componentProps.overview"
          :timeWindow="componentProps.timeWindow"
          :loading="componentProps.loading"
        />
        <TrendSection
          :trends="componentProps.trends"
          :timeWindow="componentProps.timeWindow"
          :loading="componentProps.loading"
        />
        <InsightSection
          className="workflow-dashboard-insight-section"
          :performance="componentProps.performance"
          :overview="componentProps.overview"
          :timeWindowLabel="windowLabel"
          :timestamp="componentProps.lastUpdated"
        />
      </div>
      <div class="workflow-dashboard-section-19">
        <AIPerformanceCard
          className="workflow-dashboard-aiperformance-card"
          :performance="componentProps.performance"
          :metricStatus="_derived.metricStatus"
          :health="_derived.health"
          :overview="componentProps.overview"
          :timeWindowLabel="windowLabel"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
:where(.workflow-dashboard-sparkles):is(.workflow-dashboard-sparkles) {
  height: 18px;
  width: 18px;
}

:global(.workflow-dashboard-dash-card) {
  display: flex;
  min-height: 196px;
  flex-direction: column;
}

:global(.workflow-dashboard-loading-block) {
  height: 1rem;
  width: 6rem;
}

:global(.workflow-dashboard-loading-block-2) {
  margin-top: auto;
  height: 118px;
  width: 100%;
}

:global(.workflow-dashboard-row) {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 13px;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-section) {
  margin-top: auto;
  padding-top: 0.75rem;
}

:global(.workflow-dashboard-section-2 > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:global(.workflow-dashboard-heading) {
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.5rem;
  --tw-text-opacity: 1;
  color: rgb(16 24 40 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-text) {
  margin-top: 0.25rem;
  font-size: 13px;
  --tw-text-opacity: 1;
  color: rgb(102 112 133 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-grid) {
  display: grid;
  gap: 1rem;
}

:where(.workflow-dashboard-root) :deep(.workflow-dashboard-appearance) {
  --tw-bg-opacity: 1;
  background-color: rgb(239 68 68 / var(--tw-bg-opacity, 1));
}

:where(.workflow-dashboard-root) :deep(.workflow-dashboard-appearance-2) {
  --tw-text-opacity: 1;
  color: rgb(220 38 38 / var(--tw-text-opacity, 1));
}

:where(.workflow-dashboard-root) :deep(.workflow-dashboard-appearance-3) {
  --tw-bg-opacity: 1;
  background-color: rgb(245 158 11 / var(--tw-bg-opacity, 1));
}

:where(.workflow-dashboard-root) :deep(.workflow-dashboard-appearance-4) {
  --tw-text-opacity: 1;
  color: rgb(217 119 6 / var(--tw-text-opacity, 1));
}

:where(.workflow-dashboard-root) :deep(.workflow-dashboard-appearance-5) {
  --tw-bg-opacity: 1;
  background-color: rgb(14 165 233 / var(--tw-bg-opacity, 1));
}

:where(.workflow-dashboard-root) :deep(.workflow-dashboard-appearance-6) {
  --tw-text-opacity: 1;
  color: rgb(2 132 199 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-section-3) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 0.625rem;
  padding-bottom: 0.625rem;
}

:global(.workflow-dashboard-label) {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-metric-row) {
  height: 1rem;
  width: 1rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-label-2) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:global(.workflow-dashboard-section-4) {
  margin-top: 1rem;
  border-radius: 0.75rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(241 245 249 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
  padding: 0.875rem;
}

:global(.workflow-dashboard-section-5) {
  margin-bottom: 0.75rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

:global(.workflow-dashboard-text-2) {
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-label-3) {
  font-size: 11px;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-grid-2) {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.625rem;
}

:global(.workflow-dashboard-stack > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.375rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.375rem * var(--tw-space-y-reverse));
}

:global(.workflow-dashboard-section-6) {
  display: flex;
  height: 6rem;
  align-items: flex-end;
  border-radius: 0.375rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding: 0.375rem;
}

:global(.workflow-dashboard-section-7) {
  width: 100%;
  border-radius: 0.125rem;
  transition-property: height;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 500ms;
}

:global(.workflow-dashboard-section-8) {
  text-align: center;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 600;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:global(.workflow-dashboard-section-9) {
  text-align: center;
  font-size: 11px;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-section-10) {
  text-align: center;
  font-size: 10px;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-section-11) {
  margin-bottom: 0.375rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

:global(.workflow-dashboard-section-12 > :not([hidden]) ~ :not([hidden])) {
  --tw-divide-y-reverse: 0;
  border-top-width: calc(1px * calc(1 - var(--tw-divide-y-reverse)));
  border-bottom-width: calc(1px * var(--tw-divide-y-reverse));
  --tw-divide-opacity: 1;
  border-color: rgb(241 245 249 / var(--tw-divide-opacity, 1));
}

:global(.workflow-dashboard-section-13) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
}

:global(.workflow-dashboard-label-4) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-label-5) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-dash-card-2) {
  display: flex;
  flex-direction: column;
}

:global(.workflow-dashboard-section-14) {
  margin-bottom: 1rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

:global(.workflow-dashboard-heading-2) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-label-6) {
  border-radius: 9999px;
  padding-left: 0.625rem;
  padding-right: 0.625rem;
  padding-top: 0.25rem;
  padding-bottom: 0.25rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
}

:global(.workflow-dashboard-section-15) {
  display: flex;
  flex: 1 1 0%;
  align-items: center;
  justify-content: center;
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
}

:global(.workflow-dashboard-section-16) {
  position: relative;
}

:global(.workflow-dashboard-svg) {
  --tw-rotate: -90deg;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:global(.workflow-dashboard-circle) {
  transition-property: all;
  transition-duration: 700ms;
  transition-timing-function: cubic-bezier(0, 0, 0.2, 1);
}

:global(.workflow-dashboard-stack-2) {
  position: absolute;
  inset: 0px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

:global(.workflow-dashboard-label-7) {
  font-size: 1.5rem;
  line-height: 2rem;
  font-weight: 700;
}

:global(.workflow-dashboard-label-8) {
  margin-top: 0.125rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.workflow-dashboard-root) :deep(.workflow-dashboard-anomaly) {
  --tw-bg-opacity: 1;
  background-color: rgb(254 242 242 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(220 38 38 / var(--tw-text-opacity, 1));
}

:where(.workflow-dashboard-root) :deep(.workflow-dashboard-trend) {
  --tw-bg-opacity: 1;
  background-color: rgb(239 246 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.workflow-dashboard-root) :deep(.workflow-dashboard-recommendation) {
  --tw-bg-opacity: 1;
  background-color: rgb(255 251 235 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(217 119 6 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-section-17) {
  border-radius: 0.75rem;
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
  padding: 0.75rem;
}

:global(.workflow-dashboard-row-2) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:global(.workflow-dashboard-label-9) {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.25rem;
  border-radius: 0.375rem;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
}

:global(.workflow-dashboard-insight-card) {
  height: 0.875rem;
  width: 0.875rem;
}

:global(.workflow-dashboard-text-3) {
  min-width: 0px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(30 41 59 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-text-4) {
  margin-top: 0.375rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-text-5) {
  margin-top: 0.25rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-row-3) {
  margin-bottom: 1rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

:global(.workflow-dashboard-label-10) {
  font-size: 11px;
  --tw-text-opacity: 1;
  color: rgb(152 162 179 / var(--tw-text-opacity, 1));
}

:global(.workflow-dashboard-grid-3) {
  display: grid;
  flex: 1 1 0%;
  gap: 0.75rem;
}

:where(.workflow-dashboard-stack-3):is(.workflow-dashboard-stack-3) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.75rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.75rem * var(--tw-space-y-reverse));
}

:where(.workflow-dashboard-section-18):is(.workflow-dashboard-section-18) {
  opacity: 0.6;
  transition-property: opacity;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.workflow-dashboard-grid-4):is(.workflow-dashboard-grid-4) {
  display: grid;
  gap: 1rem;
}

:where(.workflow-dashboard-stack-4):is(.workflow-dashboard-stack-4) {
  display: flex;
  min-width: 0px;
  flex-direction: column;
  gap: 1rem;
}

:where(.workflow-dashboard-insight-section):is(.workflow-dashboard-insight-section) {
  flex: 1 1 0%;
}

:where(.workflow-dashboard-section-19):is(.workflow-dashboard-section-19) {
  min-width: 0px;
}

:where(.workflow-dashboard-aiperformance-card):is(.workflow-dashboard-aiperformance-card) {
  height: 100%;
}

@media (min-width: 640px) {
  :where(.workflow-dashboard-kpi-band):is(.workflow-dashboard-kpi-band) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  :global(.workflow-dashboard-grid) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1280px) {
  :where(.workflow-dashboard-kpi-band):is(.workflow-dashboard-kpi-band) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (min-width: 1280px) {
  :where(.workflow-dashboard-grid-4):is(.workflow-dashboard-grid-4) {
    grid-template-columns: repeat(12, minmax(0, 1fr));
  }
}

@media (min-width: 1280px) {
  :where(.workflow-dashboard-stack-4):is(.workflow-dashboard-stack-4) {
    grid-column: span 8 / span 8;
  }
}

@media (min-width: 1280px) {
  :where(.workflow-dashboard-section-19):is(.workflow-dashboard-section-19) {
    grid-column: span 4 / span 4;
  }
}

:where(.workflow-dashboard-root) :deep(.workflow-health-healthy) {
  background-color: #d1fae5;
  color: #047857;
}

:where(.workflow-dashboard-root) :deep(.workflow-health-attention) {
  background-color: #fef3c7;
  color: #b45309;
}

:where(.workflow-dashboard-root) :deep(.workflow-health-critical) {
  background-color: #fee2e2;
  color: #b91c1c;
}

:where(.workflow-dashboard-root) :deep(.workflow-health-unknown) {
  background-color: #f1f5f9;
  color: #64748b;
}

@media (min-width: 768px) {
  :where(.workflow-dashboard-root) :deep(.workflow-insights-pair) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  :where(.workflow-dashboard-root) :deep(.workflow-insights-trio) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
