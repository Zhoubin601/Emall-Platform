<script setup lang="ts">
defineOptions({
  name: 'RagTraceDetailPage',
  inheritAttrs: false
})
import { createVNode, createTextVNode, defineComponent, computed, shallowRef } from 'vue'
import type { LucideIcon } from 'lucide-vue-next'
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { RouterLink, useRoute } from 'vue-router'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
  XCircle,
  Loader2,
  Activity,
  Clock,
  Zap,
  User,
  Calendar,
  Hash,
  X,
  Copy
} from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button.vue'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card.vue'
import { cn } from '@/lib/utils'
import { getRagTraceDetail, type RagTraceDetail } from '@/services/ragTraceService'
import { getErrorMessage } from '@/utils/error'
import TraceStatusChip from '@/pages/admin/traces/components/TraceStatusChip.vue'
import {
  clamp,
  formatDateTime,
  formatDuration,
  normalizeStatus,
  prettifyNodeName,
  resolveNodeDuration,
  toTimestamp,
  type TimelineNode
} from '@/pages/admin/traces/traceUtils'

// ============ 工具函数 ============

const decodeTraceId = (value?: string): string => {
  if (!value) return ''
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}
const copyToClipboard = (text: string, label: string) => {
  navigator.clipboard
    .writeText(text)
    .then(() => {
      toast.success(`${label} 已复制`)
    })
    .catch(() => {
      toast.error('复制失败')
    })
}

// ============ 状态颜色 ============

const nodeTypeChipClass = (type?: string | null): string => {
  const normalized = (type || "").trim().toUpperCase();
  if (normalized === "ROOT") return 'trace-node-type-root';
  if (normalized === "USER_TTFT") return 'trace-node-type-user-ttft';
  if (normalized === "LLM_TTFT") return 'trace-node-type-llm-ttft';
  if (normalized === "LLM_PROVIDER") return 'trace-node-type-llm-provider';
  if (normalized === "LLM_ROUTING") return 'trace-node-type-llm-routing';
  if (normalized === "GUIDANCE") return 'trace-node-type-guidance';
  if (normalized === "INTENT") return 'trace-node-type-intent';
  if (normalized === "REWRITE") return 'trace-node-type-rewrite';
  if (normalized === "RETRIEVE" || normalized === "RAG_NODE") return 'trace-node-type-retrieval';
  if (normalized === "TITLE_GEN") return 'trace-node-type-title';
  if (normalized.startsWith("MCP")) return 'trace-node-type-mcp';
  return 'trace-node-type-default';
};

type StatusType = 'success' | 'failed' | 'running' | 'default'
const STATUS_COLORS: Record<
  StatusType,
  {
    dot: string
    bar: string
  }
> = {
  success: {
    dot: 'trace-status-success-dot',
    bar: 'trace-status-success-bar'
  },
  failed: {
    dot: 'trace-status-failed-dot',
    bar: 'trace-status-failed-bar'
  },
  running: {
    dot: 'trace-status-running-dot',
    bar: 'trace-status-running-bar'
  },
  default: {
    dot: 'trace-status-idle',
    bar: 'trace-status-idle'
  }
}
const getStatusColors = (status?: string | null) => {
  const normalized = normalizeStatus(status) as StatusType
  return STATUS_COLORS[normalized] || STATUS_COLORS.default
}

// ============ 子组件 ============
const MetricItem = defineComponent(
  (componentProps: {
    icon: LucideIcon
    label: string
    value: string | number
    variant?: 'default' | 'success' | 'error' | 'warning' | 'primary'
  }) => {
    const styles = {
      default: 'trace-detail-value-default',
      success: 'trace-detail-value-success',
      error: 'trace-detail-value-error',
      warning: 'trace-detail-value-warning',
      primary: 'trace-detail-value-primary'
    }
    return () => {
      return createVNode(
        'div',
        {
          class: 'rag-trace-detail-row'
        },
        [
          createVNode(
            componentProps.icon,
            {
              class: cn(
                'rag-trace-detail-metric-item',
                styles[componentProps.variant === undefined ? 'default' : componentProps.variant]
              )
            },
            null
          ),
          createVNode(
            'span',
            {
              class: cn(
                'rag-trace-detail-label',
                styles[componentProps.variant === undefined ? 'default' : componentProps.variant]
              )
            },
            [componentProps.value]
          ),
          createVNode(
            'span',
            {
              class: 'rag-trace-detail-label-2'
            },
            [componentProps.label]
          )
        ]
      )
    }
  },
  {
    name: 'MetricItem',
    inheritAttrs: false,
    props: ['icon', 'label', 'value', 'variant']
  }
)
const TimeScale = defineComponent(
  (componentProps: { totalMs: number }) => {
    const ticks = [0, 25, 50, 75, 100]
    return () => {
      return createVNode(
        'div',
        {
          class: 'rag-trace-detail-section'
        },
        [
          ticks.map((percent) =>
            createVNode(
              'div',
              {
                key: percent,
                class: 'rag-trace-detail-stack',
                style: {
                  left: `${percent}%`,
                  transform: 'translateX(-50%)'
                }
              },
              [
                createVNode(
                  'div',
                  {
                    class: 'rag-trace-detail-section-2'
                  },
                  null
                ),
                createVNode(
                  'span',
                  {
                    class: 'rag-trace-detail-label-3'
                  },
                  [formatDuration((componentProps.totalMs * percent) / 100)]
                )
              ]
            )
          )
        ]
      )
    }
  },
  {
    name: 'TimeScale',
    inheritAttrs: false,
    props: ['totalMs']
  }
)
const WaterfallRow = defineComponent(
  (componentProps: {
    node: TimelineNode & {
      depthValue: number
      resolvedDurationMs: number
      offsetMs: number
      leftPercent: number
      widthPercent: number
    }
    nodeDisplayName: string
    nodeStatus: string | null
    isTopSlowest?: boolean
    isSelected?: boolean
    isRoot?: boolean
    onSelect?: () => void
  }) => {
    const colors = computed(() => getStatusColors(componentProps.nodeStatus))
    const depth = computed(() =>
      componentProps.isRoot ? 0 : Math.min(Math.max(componentProps.node.depthValue - 1, 0), 6)
    )
    const clickable = computed(() => !!componentProps.onSelect)
    return () => {
      return createVNode(
        'div',
        {
          onClick: componentProps.onSelect,
          class: cn(
            'group rag-trace-detail-grid',
            clickable.value && 'rag-trace-detail-section-3',
            componentProps.isRoot && 'rag-trace-detail-section-4',
            componentProps.isTopSlowest &&
              !componentProps.isSelected &&
              !componentProps.isRoot &&
              'rag-trace-detail-section-5',
            componentProps.isSelected && 'rag-trace-detail-section-6'
          )
        },
        [
          createVNode(
            'div',
            {
              class: 'rag-trace-detail-row-2'
            },
            [
              depth.value > 0 &&
                createVNode(
                  'div',
                  {
                    class: 'rag-trace-detail-section-7'
                  },
                  [
                    Array.from({
                      length: depth.value
                    }).map((_, idx) => {
                      const isLast = idx === depth.value - 1
                      return createVNode(
                        'span',
                        {
                          key: idx,
                          class: cn('rag-trace-detail-marker', 'rag-trace-detail-marker-2', isLast && 'rag-trace-detail-marker-3'),
                          style: {
                            marginTop: isLast ? -10 : 0
                          }
                        },
                        null
                      )
                    })
                  ]
                ),
              createVNode(
                'span',
                {
                  class: cn(
                    'rag-trace-detail-marker-4',
                    colors.value.dot
                  )
                },
                null
              ),
              createVNode(
                'span',
                {
                  class: cn(
                    'rag-trace-detail-marker-5',
                    componentProps.isRoot
                      ? 'rag-trace-detail-label-4'
                      : 'rag-trace-detail-label-5'
                  ),
                  title: componentProps.nodeDisplayName
                },
                [componentProps.nodeDisplayName]
              ),
              componentProps.isTopSlowest &&
                !componentProps.isRoot &&
                createVNode(
                  Zap,
                  {
                    class: 'rag-trace-detail-zap'
                  },
                  null
                )
            ]
          ),
          createVNode(
            'div',
            {
              class: 'rag-trace-detail-section-8'
            },
            [
              createVNode(
                'span',
                {
                  class: cn(
                    'rag-trace-detail-label-6',
                    nodeTypeChipClass(componentProps.node.nodeType)
                  ),
                  title: componentProps.node.nodeType || '-'
                },
                [componentProps.node.nodeType || '-']
              )
            ]
          ),
          createVNode(
            'div',
            {
              class: 'rag-trace-detail-section-8'
            },
            [
              createVNode(
                'div',
                {
                  class: 'rag-trace-detail-content'
                },
                [
                  [25, 50, 75].map((p) =>
                    createVNode(
                      'div',
                      {
                        key: p,
                        class: 'rag-trace-detail-section-9',
                        style: {
                          left: `${p}%`
                        }
                      },
                      null
                    )
                  ),
                  createVNode(
                    'div',
                    {
                      class: cn(
                        'rag-trace-detail-section-10',
                        colors.value.bar,
                        'rag-trace-detail-section-11'
                      ),
                      style: {
                        left: `${componentProps.node.leftPercent}%`,
                        width: `${Math.max(componentProps.node.widthPercent, 0.5)}%`,
                        minWidth: '4px'
                      },
                      title: `${componentProps.nodeDisplayName} - ${formatDuration(componentProps.node.resolvedDurationMs)}`
                    },
                    null
                  )
                ]
              )
            ]
          ),
          createVNode(
            'div',
            {
              class: 'rag-trace-detail-section-12'
            },
            [
              createVNode(
                'p',
                {
                  class: 'rag-trace-detail-text'
                },
                [formatDuration(componentProps.node.resolvedDurationMs)]
              ),
              createVNode(
                'p',
                {
                  class: 'rag-trace-detail-text-2'
                },
                [createTextVNode('@'), formatDuration(componentProps.node.offsetMs)]
              )
            ]
          )
        ]
      )
    }
  },
  {
    name: 'WaterfallRow',
    inheritAttrs: false,
    props: ['node', 'nodeDisplayName', 'nodeStatus', 'isTopSlowest', 'isSelected', 'isRoot', 'onSelect']
  }
)
const NodeDetailCard = defineComponent(
  (componentProps: { node: TimelineNode | RagTraceDetail['nodes'][number]; onClose: () => void }) => {
    const nodeStatus = computed(() => normalizeStatus(componentProps.node.status))
    const displayName = computed(() =>
      prettifyNodeName(
        componentProps.node.nodeName || componentProps.node.methodName || componentProps.node.nodeId
      )
    )
    const durationMs = computed(() => resolveNodeDuration(componentProps.node))
    return () => {
      return createVNode(Card, null, {
        default: () => [
          createVNode(
            CardHeader,
            {
              className: 'rag-trace-detail-card-header'
            },
            {
              default: () => [
                createVNode(
                  'div',
                  {
                    class: 'rag-trace-detail-row-3'
                  },
                  [
                    createVNode(
                      'div',
                      {
                        class: 'rag-trace-detail-row-4'
                      },
                      [
                        createVNode(
                          CardTitle,
                          {
                            className: 'rag-trace-detail-card-title',
                            title: displayName.value
                          },
                          {
                            default: () => [displayName.value]
                          }
                        ),
                        createVNode(
                          TraceStatusChip,
                          {
                            status: componentProps.node.status
                          },
                          null
                        ),
                        createVNode(
                          'span',
                          {
                            class: cn(
                              'rag-trace-detail-label-7',
                              nodeTypeChipClass(componentProps.node.nodeType)
                            )
                          },
                          [componentProps.node.nodeType || '-']
                        )
                      ]
                    ),
                    createVNode(
                      Button,
                      {
                        variant: 'ghost',
                        size: 'sm',
                        onClick: componentProps.onClose,
                        className: 'rag-trace-detail-button'
                      },
                      {
                        default: () => [
                          createVNode(
                            X,
                            {
                              class: 'rag-trace-detail-metric-item'
                            },
                            null
                          )
                        ]
                      }
                    )
                  ]
                )
              ]
            }
          ),
          createVNode(
            CardContent,
            {
              className: 'rag-trace-detail-card-content'
            },
            {
              default: () => [
                createVNode(
                  'div',
                  {
                    class: 'rag-trace-detail-grid-2'
                  },
                  [
                    createVNode(
                      DetailField,
                      {
                        label: 'Node Id',
                        value: componentProps.node.nodeId,
                        mono: true,
                        copyable: true
                      },
                      null
                    ),
                    createVNode(
                      DetailField,
                      {
                        label: 'Parent Node Id',
                        value: componentProps.node.parentNodeId || '-',
                        mono: true,
                        copyable: !!componentProps.node.parentNodeId
                      },
                      null
                    ),
                    createVNode(
                      DetailField,
                      {
                        label: '耗时',
                        value: formatDuration(durationMs.value),
                        highlight: nodeStatus.value === 'failed' ? 'error' : 'primary'
                      },
                      null
                    ),
                    createVNode(
                      DetailField,
                      {
                        label: '深度',
                        value: String(componentProps.node.depth ?? 0)
                      },
                      null
                    ),
                    createVNode(
                      DetailField,
                      {
                        label: '开始时间',
                        value: formatDateTime(componentProps.node.startTime ?? undefined)
                      },
                      null
                    ),
                    createVNode(
                      DetailField,
                      {
                        label: '结束时间',
                        value: formatDateTime(componentProps.node.endTime ?? undefined)
                      },
                      null
                    ),
                    componentProps.node.className &&
                      createVNode(
                        DetailField,
                        {
                          label: '类',
                          value: componentProps.node.className,
                          mono: true
                        },
                        null
                      ),
                    componentProps.node.methodName &&
                      createVNode(
                        DetailField,
                        {
                          label: '方法',
                          value: componentProps.node.methodName,
                          mono: true
                        },
                        null
                      )
                  ]
                ),
                componentProps.node.errorMessage &&
                  createVNode(
                    'div',
                    {
                      class: 'rag-trace-detail-row-5'
                    },
                    [
                      createVNode(
                        AlertTriangle,
                        {
                          class: 'rag-trace-detail-alert-triangle'
                        },
                        null
                      ),
                      createVNode(
                        'div',
                        {
                          class: 'rag-trace-detail-section-13'
                        },
                        [
                          createVNode(
                            'p',
                            {
                              class: 'rag-trace-detail-text-3'
                            },
                            [createTextVNode('错误信息')]
                          ),
                          createVNode(
                            'p',
                            {
                              class: 'rag-trace-detail-text-4'
                            },
                            [componentProps.node.errorMessage]
                          )
                        ]
                      )
                    ]
                  ),
                componentProps.node.extraData &&
                  createVNode('div', null, [
                    createVNode(
                      'p',
                      {
                        class: 'rag-trace-detail-text-5'
                      },
                      [createTextVNode('额外数据')]
                    ),
                    createVNode(
                      'pre',
                      {
                        class:
                          'rag-trace-detail-pre'
                      },
                      [tryPrettyJson(componentProps.node.extraData)]
                    )
                  ])
              ]
            }
          )
        ]
      })
    }
  },
  {
    name: 'NodeDetailCard',
    inheritAttrs: false,
    props: ['node', 'onClose']
  }
)
const DetailField = defineComponent(
  (componentProps: {
    label: string
    value: string
    mono?: boolean
    copyable?: boolean
    highlight?: 'primary' | 'error'
  }) => {
    const highlightClass = computed(() =>
      componentProps.highlight === 'error'
        ? 'rag-trace-detail-highlight'
        : componentProps.highlight === 'primary'
          ? 'rag-trace-detail-highlight-2'
          : 'trace-detail-value-node'
    )
    return () => {
      return createVNode(
        'div',
        {
          class: 'rag-trace-detail-row-4'
        },
        [
          createVNode(
            'span',
            {
              class: 'rag-trace-detail-label-8'
            },
            [componentProps.label]
          ),
          createVNode(
            'span',
            {
              class: cn(
                'rag-trace-detail-marker-5',
                componentProps.mono && 'rag-trace-detail-label-9',
                highlightClass.value,
                componentProps.copyable && 'rag-trace-detail-marker-6'
              ),
              title: componentProps.value,
              onClick: componentProps.copyable
                ? () => copyToClipboard(componentProps.value, componentProps.label)
                : undefined
            },
            [componentProps.value]
          ),
          componentProps.copyable &&
            createVNode(
              Copy,
              {
                class: 'rag-trace-detail-copy'
              },
              null
            )
        ]
      )
    }
  },
  {
    name: 'DetailField',
    inheritAttrs: false,
    props: ['label', 'value', 'mono', 'copyable', 'highlight']
  }
)
function tryPrettyJson(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return raw
  }
}

// ============ 主组件 ============

const route = useRoute()
const rawTraceId = computed(() => route.params.traceId as string | undefined)
const traceId = computed(() => decodeTraceId(rawTraceId.value))
const detailRequestRef = shallowRef(0)
const detail = shallowRef<RagTraceDetail | null>(null),
  setDetail = refSetter(detail)
const detailLoading = shallowRef(false),
  setDetailLoading = refSetter(detailLoading)
const activeNodeId = shallowRef<string | null>(null),
  setActiveNodeId = refSetter(activeNodeId)
const loadDetail = async (nextTraceId: string) => {
  if (!nextTraceId) return
  const requestId = ++detailRequestRef.value
  setDetailLoading(true)
  try {
    const result = await getRagTraceDetail(nextTraceId)
    if (detailRequestRef.value !== requestId) return
    setDetail(result)
  } catch (error) {
    if (detailRequestRef.value !== requestId) return
    toast.error(getErrorMessage(error, '加载链路详情失败'))
    console.error(error)
    setDetail(null)
  } finally {
    if (detailRequestRef.value === requestId) {
      setDetailLoading(false)
    }
  }
}
const selectedRun = computed(() => detail.value?.run || null)
const timeline = computed(() => {
  const nodes = detail.value?.nodes || []
  if (!nodes.length && !selectedRun.value)
    return {
      totalWindowMs: 0,
      nodes: [] as TimelineNode[]
    }
  const normalized = nodes.map((node) => {
    const startTs = toTimestamp(node.startTime)
    const endTs = toTimestamp(node.endTime)
    const resolvedDurationMs = resolveNodeDuration(node)
    const depthValue = Math.max(0, Number(node.depth ?? 0)) + 1
    const resolvedStartTs = startTs ?? 0
    const resolvedEndTs = endTs ?? (resolvedStartTs > 0 ? resolvedStartTs + resolvedDurationMs : 0)
    return {
      ...node,
      depthValue,
      resolvedDurationMs,
      startTs: resolvedStartTs,
      endTs: resolvedEndTs
    }
  })
  const withTime = normalized.filter((item) => item.startTs > 0)
  const runStartTs = toTimestamp(selectedRun.value?.startTime)
  const baseStart =
    runStartTs ??
    (withTime.length
      ? withTime.reduce((min, item) => Math.min(min, item.startTs), withTime[0].startTs)
      : Date.now())
  const runEndTs = toTimestamp(selectedRun.value?.endTime)
  const maxEnd = withTime.length
    ? withTime.reduce(
        (max, item) => Math.max(max, item.endTs || item.startTs),
        withTime[0].endTs || withTime[0].startTs
      )
    : baseStart
  const runDuration = Number(selectedRun.value?.durationMs ?? 0)
  const resolvedRunEnd = runEndTs ?? (runDuration > 0 ? baseStart + runDuration : maxEnd)
  const windowDuration = Math.max(resolvedRunEnd - baseStart, runDuration, maxEnd - baseStart, 1)
  const rootRow = selectedRun.value
    ? {
        traceId: selectedRun.value.traceId,
        nodeId: '__root__',
        parentNodeId: null,
        depth: -1,
        nodeType: 'ROOT',
        nodeName: selectedRun.value.traceName || 'rag-stream-chat',
        className: null,
        methodName: selectedRun.value.entryMethod || null,
        status: selectedRun.value.status,
        errorMessage: selectedRun.value.errorMessage,
        durationMs: selectedRun.value.durationMs ?? null,
        startTime: selectedRun.value.startTime ?? null,
        endTime: selectedRun.value.endTime ?? null,
        extraData: null,
        depthValue: 0,
        resolvedDurationMs: Math.max(resolvedRunEnd - baseStart, 1),
        startTs: baseStart,
        endTs: resolvedRunEnd
      }
    : null

  // 使用 parentNodeId 构建树，DFS 遍历确定显示顺序
  const childrenMap = new Map<string, typeof normalized>()
  const treeRoots: typeof normalized = []
  for (const node of normalized) {
    const parentId = node.parentNodeId
    if (!parentId) {
      treeRoots.push(node)
    } else {
      let siblings = childrenMap.get(parentId)
      if (!siblings) {
        siblings = []
        childrenMap.set(parentId, siblings)
      }
      siblings.push(node)
    }
  }
  const sortSiblings = (list: typeof normalized) =>
    list.sort((a, b) => a.startTs - b.startTs || a.depthValue - b.depthValue)
  sortSiblings(treeRoots)
  for (const siblings of childrenMap.values()) {
    sortSiblings(siblings)
  }
  const ordered: typeof normalized = []
  const dfsStack = [...treeRoots].reverse()
  while (dfsStack.length > 0) {
    const node = dfsStack.pop()!
    ordered.push(node)
    const children = childrenMap.get(node.nodeId)
    if (children) {
      for (let i = children.length - 1; i >= 0; i--) {
        dfsStack.push(children[i])
      }
    }
  }
  const orderedSet = new Set(ordered.map((n) => n.nodeId))
  for (const node of normalized) {
    if (!orderedSet.has(node.nodeId)) {
      ordered.push(node)
    }
  }
  const rows = [...(rootRow ? [rootRow] : []), ...ordered].map((node) => {
    const offsetMs = node.startTs > 0 ? Math.max(0, node.startTs - baseStart) : 0
    const leftPercent = clamp((offsetMs / windowDuration) * 100, 0, 99.2)
    const widthPercent = clamp(
      (Math.max(node.resolvedDurationMs, 1) / windowDuration) * 100,
      0.8,
      100 - leftPercent
    )
    return {
      ...node,
      offsetMs,
      leftPercent,
      widthPercent
    }
  })
  return {
    totalWindowMs: windowDuration,
    nodes: rows
  }
})
const stats = computed(() => {
  const nodes = detail.value?.nodes || []
  const total = nodes.length
  const failed = nodes.filter((n) => normalizeStatus(n.status) === 'failed').length
  const success = nodes.filter((n) => normalizeStatus(n.status) === 'success').length
  const running = nodes.filter((n) => normalizeStatus(n.status) === 'running').length
  const durations = nodes.map((n) => resolveNodeDuration(n))
  const avgDuration = total > 0 ? Math.round(durations.reduce((a, b) => a + b, 0) / total) : 0
  const sortedByDuration = [...nodes].sort((a, b) => resolveNodeDuration(b) - resolveNodeDuration(a))
  const topSlowestId = sortedByDuration[0]?.nodeId
  const userTtftNode = nodes.find((n) => (n.nodeType || '').toUpperCase() === 'USER_TTFT')
  const llmTtftNode = nodes.find((n) => (n.nodeType || '').toUpperCase() === 'LLM_TTFT')
  const ttftMs = userTtftNode
    ? resolveNodeDuration(userTtftNode)
    : llmTtftNode
      ? resolveNodeDuration(llmTtftNode)
      : null
  const ttftKind: 'user' | 'llm' | null = userTtftNode ? 'user' : llmTtftNode ? 'llm' : null
  return {
    total,
    failed,
    success,
    running,
    avgDuration,
    topSlowestId,
    ttftMs,
    ttftKind
  }
})
const activeNode = computed(() => {
  if (!activeNodeId.value) return null
  return detail.value?.nodes?.find((n) => n.nodeId === activeNodeId.value) || null
})
watchEffectWithCleanup(
  () => {
    if (!traceId.value) {
      detailRequestRef.value += 1
      setDetail(null)
      setDetailLoading(false)
      return
    }
    loadDetail(traceId.value)
  },
  () => [traceId.value]
)
</script>

<template>
  <template v-if="detailLoading">
    <div class="rag-trace-detail-section-14">
      <div class="rag-trace-detail-stack-2">
        <Loader2 class="rag-trace-detail-loader2" />
        <p>加载链路详情中...</p>
      </div>
    </div>
  </template>
  <template v-else-if="!traceId || !selectedRun">
    <div class="rag-trace-detail-stack-3">
      <div class="rag-trace-detail-section-15">
        <div class="rag-trace-detail-row-6">
          <RouterLink to="/admin/traces" class="rag-trace-detail-router-link">链路追踪</RouterLink>
          <span class="rag-trace-detail-label-10">/</span>
          <span class="rag-trace-detail-label-11">详情</span>
        </div>
        <Button :asChild="true" variant="outline" size="sm" className="rag-trace-detail-button-2">
          <RouterLink to="/admin/traces">
            <ArrowLeft class="rag-trace-detail-arrow-left" />
            返回列表
          </RouterLink>
        </Button>
      </div>
      <div class="rag-trace-detail-section-16">
        <div class="rag-trace-detail-section-17">
          <AlertTriangle class="rag-trace-detail-alert-triangle-2" />
          <p>{{ !traceId ? '缺少 Trace Id' : '暂无数据' }}</p>
        </div>
      </div>
    </div>
  </template>
  <template v-else>
    <div class="rag-trace-detail-stack-4">
      <div class="rag-trace-detail-section-15">
        <div class="rag-trace-detail-row-7">
          <div class="rag-trace-detail-row-6">
            <RouterLink to="/admin/traces" class="rag-trace-detail-router-link-2"
              >RAG 链路列表</RouterLink
            >
            <span class="rag-trace-detail-label-10">/</span>
          </div>
          <div class="rag-trace-detail-row-8">
            <h1 class="rag-trace-detail-heading">{{
              selectedRun.traceName || '未命名链路'
            }}</h1>
            <TraceStatusChip :status="selectedRun.status" />
          </div>
        </div>
        <div class="rag-trace-detail-row-8">
          <Button
            :asChild="true"
            variant="outline"
            size="sm"
            className="rag-trace-detail-button-2"
          >
            <RouterLink to="/admin/traces">
              <ArrowLeft class="rag-trace-detail-arrow-left" />
              返回列表
            </RouterLink>
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rag-trace-detail-button-2"
            @click="() => loadDetail(traceId)"
            :disabled="detailLoading"
          >
            <RefreshCw :class="cn('rag-trace-detail-arrow-left', detailLoading && 'rag-trace-detail-refresh-cw')" />
            刷新
          </Button>
        </div>
      </div>
      <div class="rag-trace-detail-row-9">
        <span
          class="rag-trace-detail-label-12"
          @click="() => copyToClipboard(traceId, 'Trace Id')"
          title="点击复制 Trace Id"
        >
          <Hash class="rag-trace-detail-hash" />
          {{ traceId.length > 28 ? `${traceId.slice(0, 12)}...${traceId.slice(-8)}` : traceId }}
        </span>
        <span class="rag-trace-detail-marker-7">
          <Calendar class="rag-trace-detail-hash" />
          {{ formatDateTime(selectedRun.startTime ?? undefined) }}
        </span>
        <template v-if="selectedRun.username || selectedRun.userId">
          <span class="rag-trace-detail-marker-7">
            <User class="rag-trace-detail-hash" />
            {{ selectedRun.username || selectedRun.userId }}
          </span>
        </template>
      </div>
      <template v-if="selectedRun.errorMessage">
        <div class="rag-trace-detail-row-10">
          <AlertTriangle class="rag-trace-detail-alert-triangle" />
          <div class="rag-trace-detail-section-18">
            <span class="rag-trace-detail-label-13">执行出错：</span>
            <span class="rag-trace-detail-label-14">{{ selectedRun.errorMessage }}</span>
          </div>
        </div>
      </template>
      <div
        class="rag-trace-detail-section-19"
      >
        <MetricItem
          :icon="Clock"
          label="总耗时"
          :value="formatDuration(selectedRun.durationMs ?? undefined)"
          variant="primary"
        />
        <template v-if="stats.ttftMs !== null">
          <MetricItem
            :icon="Zap"
            :label="stats.ttftKind === 'user' ? '首包' : 'LLM 首包'"
            :value="formatDuration(stats.ttftMs)"
            :variant="stats.ttftKind === 'user' ? 'primary' : 'success'"
          />
        </template>
        <MetricItem :icon="Activity" label="节点" :value="stats.total" />
        <MetricItem :icon="CheckCircle2" label="成功" :value="stats.success" variant="success" />
        <MetricItem
          :icon="XCircle"
          label="失败"
          :value="stats.failed"
          :variant="stats.failed > 0 ? 'error' : 'default'"
        />
        <template v-if="stats.running > 0">
          <MetricItem :icon="Loader2" label="运行中" :value="stats.running" variant="warning" />
        </template>
        <MetricItem :icon="Zap" label="平均耗时" :value="formatDuration(stats.avgDuration)" />
      </div>
      <Card>
        <CardHeader className="rag-trace-detail-card-header">
          <div class="rag-trace-detail-section-15">
            <CardTitle className="rag-trace-detail-text">执行时序</CardTitle>
            <span class="rag-trace-detail-label-2"
              >{{ '窗口 ' }}{{ formatDuration(timeline.totalWindowMs) }}</span
            >
          </div>
        </CardHeader>
        <CardContent className="rag-trace-detail-card-content-2">
          <template v-if="timeline.nodes.length === 0">
            <div class="rag-trace-detail-section-20">
              <Activity class="rag-trace-detail-activity" />
              <p>暂无节点记录</p>
            </div>
          </template>
          <template v-else>
            <div>
              <div
                class="rag-trace-detail-grid-3"
              >
                <span>节点</span>
                <span>类型</span>
                <span>时间线</span>
                <span class="rag-trace-detail-section-12">耗时</span>
              </div>
              <div class="rag-trace-detail-grid-4">
                <div></div>
                <div></div>
                <TimeScale :totalMs="timeline.totalWindowMs" />
                <div></div>
              </div>
              <div class="rag-trace-detail-section-21">
                <WaterfallRow
                  v-for="node in timeline.nodes"
                  :key="node.nodeId"
                  :node="node"
                  :nodeDisplayName="prettifyNodeName(node.nodeName || node.methodName || node.nodeId)"
                  :nodeStatus="normalizeStatus(node.status)"
                  :isTopSlowest="node.nodeId === stats.topSlowestId && !(node.nodeId === '__root__')"
                  :isSelected="node.nodeId === activeNodeId"
                  :isRoot="node.nodeId === '__root__'"
                  :onSelect="
                    node.nodeId === '__root__'
                      ? undefined
                      : () => setActiveNodeId(node.nodeId === activeNodeId ? null : node.nodeId)
                  "
                />
              </div>
            </div>
          </template>
        </CardContent>
      </Card>
      <template v-if="activeNode">
        <NodeDetailCard :node="activeNode" @close="() => setActiveNodeId(null)" />
      </template>
    </div>
  </template>
</template>

<style scoped>
:global(.rag-trace-detail-row) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
}

:global(.rag-trace-detail-metric-item) {
  height: 1rem;
  width: 1rem;
}

:global(.rag-trace-detail-label) {
  font-size: 1.125rem;
  line-height: 1.75rem;
  font-weight: 600;
}

:global(.rag-trace-detail-label-2) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-section) {
  position: relative;
  height: 1.5rem;
  border-bottom-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
}

:global(.rag-trace-detail-stack) {
  position: absolute;
  top: 0px;
  bottom: 0px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

:global(.rag-trace-detail-section-2) {
  height: 0.5rem;
  width: 1px;
  --tw-bg-opacity: 1;
  background-color: rgb(203 213 225 / var(--tw-bg-opacity, 1));
}

:global(.rag-trace-detail-label-3) {
  margin-top: 0.125rem;
  font-size: 10px;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-grid) {
  display: grid;
  grid-template-columns: minmax(180px,1fr) 120px 2fr 100px;
  gap: 1rem;
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 0.625rem;
  padding-bottom: 0.625rem;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.rag-trace-detail-section-3) {
  cursor: pointer;
}

:global(.rag-trace-detail-section-3:hover) {
  background-color: rgb(248 250 252 / 0.8);
}

:global(.rag-trace-detail-section-4) {
  border-bottom-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(224 231 255 / var(--tw-border-opacity, 1));
  background-color: rgb(238 242 255 / 0.4);
}

:global(.rag-trace-detail-section-5) {
  background-color: rgb(255 251 235 / 0.4);
}

:global(.rag-trace-detail-section-6) {
  background-color: rgb(239 246 255 / 0.6);
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-inset: inset;
  --tw-ring-opacity: 1;
  --tw-ring-color: rgb(191 219 254 / var(--tw-ring-opacity, 1));
}

:global(.rag-trace-detail-row-2) {
  display: flex;
  min-width: 0px;
  align-items: center;
  gap: 0.375rem;
}

:global(.rag-trace-detail-section-7) {
  display: flex;
  flex-shrink: 0;
  align-items: stretch;
  align-self: stretch;
}

:global(.rag-trace-detail-marker) {
  width: 1rem;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
}

:global(.rag-trace-detail-marker-2) {
  border-left-width: 1px;
}

:global(.rag-trace-detail-marker-3) {
  border-bottom-width: 1px;
}

:global(.rag-trace-detail-marker-4) {
  height: 0.5rem;
  width: 0.5rem;
  flex-shrink: 0;
  border-radius: 9999px;
  transition-property: transform;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.group:hover .rag-trace-detail-marker-4) {
  --tw-scale-x: 1.25;
  --tw-scale-y: 1.25;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:global(.rag-trace-detail-marker-5) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:global(.rag-trace-detail-label-4) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(49 46 129 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-label-5) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-zap) {
  height: 0.75rem;
  width: 0.75rem;
  flex-shrink: 0;
  --tw-text-opacity: 1;
  color: rgb(245 158 11 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-section-8) {
  display: flex;
  align-items: center;
}

:global(.rag-trace-detail-label-6) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border-radius: 0.25rem;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
}

:global(.rag-trace-detail-content) {
  position: relative;
  height: 1.5rem;
  width: 100%;
  overflow: hidden;
  border-radius: 0.25rem;
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
}

:global(.rag-trace-detail-section-9) {
  position: absolute;
  top: 0px;
  bottom: 0px;
  width: 1px;
  --tw-bg-opacity: 1;
  background-color: rgb(226 232 240 / var(--tw-bg-opacity, 1));
}

:global(.rag-trace-detail-section-10) {
  position: absolute;
  top: 0.25rem;
  bottom: 0.25rem;
  border-radius: 0.25rem;
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.group:hover .rag-trace-detail-section-11) {
  --tw-brightness: brightness(1.1);
  filter: var(--tw-blur) var(--tw-brightness) var(--tw-contrast) var(--tw-grayscale) var(--tw-hue-rotate) var(--tw-invert) var(--tw-saturate) var(--tw-sepia) var(--tw-drop-shadow);
}

:global(.rag-trace-detail-section-12) {
  text-align: right;
}

:global(.rag-trace-detail-text) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-text-2) {
  font-size: 10px;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-card-header) {
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
  padding-left: 1rem;
  padding-right: 1rem;
}

:global(.rag-trace-detail-row-3) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

:global(.rag-trace-detail-row-4) {
  display: flex;
  min-width: 0px;
  align-items: center;
  gap: 0.5rem;
}

:global(.rag-trace-detail-card-title) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-label-7) {
  border-radius: 0.25rem;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
}

:global(.rag-trace-detail-button) {
  height: 1.75rem;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-button:hover) {
  --tw-text-opacity: 1;
  color: rgb(30 41 59 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-card-content > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.75rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.75rem * var(--tw-space-y-reverse));
}

:global(.rag-trace-detail-card-content) {
  padding-left: 1rem;
  padding-right: 1rem;
  padding-bottom: 1rem;
  padding-top: 0px;
}

:global(.rag-trace-detail-grid-2) {
  display: grid;
  grid-template-columns: repeat(1, minmax(0, 1fr));
  column-gap: 1.5rem;
  row-gap: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
}

:global(.rag-trace-detail-row-5) {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  border-radius: 0.5rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(254 202 202 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(254 242 242 / var(--tw-bg-opacity, 1));
  padding: 0.75rem;
}

:global(.rag-trace-detail-alert-triangle) {
  margin-top: 0.125rem;
  height: 1rem;
  width: 1rem;
  flex-shrink: 0;
  --tw-text-opacity: 1;
  color: rgb(239 68 68 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-section-13) {
  font-size: 0.75rem;
  line-height: 1rem;
}

:global(.rag-trace-detail-text-3) {
  margin-bottom: 0.25rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(153 27 27 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-text-4) {
  white-space: pre-wrap;
  word-break: break-all;
  --tw-text-opacity: 1;
  color: rgb(185 28 28 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-text-5) {
  margin-bottom: 0.25rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-pre) {
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-all;
  border-radius: 0.25rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
  padding: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-highlight) {
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(220 38 38 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-highlight-2) {
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-label-8) {
  flex-shrink: 0;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-label-9) {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
}

:global(.rag-trace-detail-marker-6) {
  cursor: pointer;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.rag-trace-detail-marker-6:hover) {
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:global(.rag-trace-detail-copy) {
  height: 0.75rem;
  width: 0.75rem;
  flex-shrink: 0;
  --tw-text-opacity: 1;
  color: rgb(203 213 225 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-section-14):is(.rag-trace-detail-section-14) {
  display: flex;
  min-height: 400px;
  align-items: center;
  justify-content: center;
}

:where(.rag-trace-detail-stack-2):is(.rag-trace-detail-stack-2) {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-loader2):is(.rag-trace-detail-loader2) {
  height: 2rem;
  width: 2rem;
  animation: spin 1s linear infinite;
}

:where(.rag-trace-detail-stack-3):is(.rag-trace-detail-stack-3) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1.5rem * var(--tw-space-y-reverse));
}

:where(.rag-trace-detail-section-15):is(.rag-trace-detail-section-15) {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

:where(.rag-trace-detail-row-6):is(.rag-trace-detail-row-6) {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:where(.rag-trace-detail-router-link):is(.rag-trace-detail-router-link) {
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-router-link):is(.rag-trace-detail-router-link):hover {
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-label-10):is(.rag-trace-detail-label-10) {
  --tw-text-opacity: 1;
  color: rgb(203 213 225 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-label-11):is(.rag-trace-detail-label-11) {
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-button-2):is(.rag-trace-detail-button-2) {
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-button-2):is(.rag-trace-detail-button-2):hover {
  --tw-text-opacity: 1;
  color: rgb(30 41 59 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-arrow-left):is(.rag-trace-detail-arrow-left) {
  margin-right: 0.375rem;
  height: 1rem;
  width: 1rem;
}

:where(.rag-trace-detail-section-16):is(.rag-trace-detail-section-16) {
  display: flex;
  min-height: 300px;
  align-items: center;
  justify-content: center;
}

:where(.rag-trace-detail-section-17):is(.rag-trace-detail-section-17) {
  text-align: center;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-alert-triangle-2):is(.rag-trace-detail-alert-triangle-2) {
  margin-left: auto;
  margin-right: auto;
  margin-bottom: 1rem;
  height: 3rem;
  width: 3rem;
  --tw-text-opacity: 1;
  color: rgb(203 213 225 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-stack-4):is(.rag-trace-detail-stack-4) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:where(.rag-trace-detail-stack-4):is(.rag-trace-detail-stack-4) {
  padding-bottom: 2rem;
}

:where(.rag-trace-detail-row-7):is(.rag-trace-detail-row-7) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

:where(.rag-trace-detail-router-link-2):is(.rag-trace-detail-router-link-2) {
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.rag-trace-detail-router-link-2):is(.rag-trace-detail-router-link-2):hover {
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-row-8):is(.rag-trace-detail-row-8) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.rag-trace-detail-heading):is(.rag-trace-detail-heading) {
  font-size: 1.125rem;
  line-height: 1.75rem;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(15 23 42 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-refresh-cw):is(.rag-trace-detail-refresh-cw) {
  animation: spin 1s linear infinite;
}

:where(.rag-trace-detail-row-9):is(.rag-trace-detail-row-9) {
  display: flex;
  align-items: center;
  gap: 1rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-label-12):is(.rag-trace-detail-label-12) {
  display: flex;
  cursor: pointer;
  align-items: center;
  gap: 0.25rem;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.rag-trace-detail-label-12):is(.rag-trace-detail-label-12):hover {
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-hash):is(.rag-trace-detail-hash) {
  height: 0.75rem;
  width: 0.75rem;
}

:where(.rag-trace-detail-marker-7):is(.rag-trace-detail-marker-7) {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

:where(.rag-trace-detail-row-10):is(.rag-trace-detail-row-10) {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  border-radius: 0.5rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(254 202 202 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(254 242 242 / var(--tw-bg-opacity, 1));
  padding: 0.75rem;
}

:where(.rag-trace-detail-section-18):is(.rag-trace-detail-section-18) {
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:where(.rag-trace-detail-label-13):is(.rag-trace-detail-label-13) {
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(153 27 27 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-label-14):is(.rag-trace-detail-label-14) {
  margin-left: 0.25rem;
  --tw-text-opacity: 1;
  color: rgb(220 38 38 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-section-19):is(.rag-trace-detail-section-19) {
  display: flex;
  align-items: center;
  border-radius: 0.5rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
}

:where(.rag-trace-detail-section-19):is(.rag-trace-detail-section-19) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-divide-x-reverse: 0;
  border-right-width: calc(1px * var(--tw-divide-x-reverse));
  border-left-width: calc(1px * calc(1 - var(--tw-divide-x-reverse)));
  --tw-divide-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-divide-opacity, 1));
}

:where(.rag-trace-detail-card-content-2):is(.rag-trace-detail-card-content-2) {
  padding: 0px;
}

:where(.rag-trace-detail-section-20):is(.rag-trace-detail-section-20) {
  padding-top: 4rem;
  padding-bottom: 4rem;
  text-align: center;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-activity):is(.rag-trace-detail-activity) {
  margin-left: auto;
  margin-right: auto;
  margin-bottom: 0.75rem;
  height: 2.5rem;
  width: 2.5rem;
  opacity: 0.5;
}

:where(.rag-trace-detail-grid-3):is(.rag-trace-detail-grid-3) {
  display: grid;
  grid-template-columns: minmax(180px,1fr) 120px 2fr 100px;
  gap: 1rem;
  border-top-width: 1px;
  border-bottom-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(241 245 249 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:where(.rag-trace-detail-grid-4):is(.rag-trace-detail-grid-4) {
  display: grid;
  grid-template-columns: minmax(180px,1fr) 120px 2fr 100px;
  gap: 1rem;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding-left: 1rem;
  padding-right: 1rem;
}

:where(.rag-trace-detail-section-21):is(.rag-trace-detail-section-21) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-divide-y-reverse: 0;
  border-top-width: calc(1px * calc(1 - var(--tw-divide-y-reverse)));
  border-bottom-width: calc(1px * var(--tw-divide-y-reverse));
  --tw-divide-opacity: 1;
  border-color: rgb(248 250 252 / var(--tw-divide-opacity, 1));
}

@media (min-width: 768px) {
  :global(.rag-trace-detail-grid-2) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@keyframes spin {
    to {
        transform: rotate(360deg)
    }
}

:global(.trace-status-success-dot) {
  background-color: #10b981;
}

:global(.trace-status-success-bar) {
  background-color: #34d399;
}

:global(.trace-status-failed-dot) {
  background-color: #ef4444;
}

:global(.trace-status-failed-bar) {
  background-color: #f87171;
}

:global(.trace-status-running-dot) {
  background-color: #f59e0b;
}

:global(.trace-status-running-bar) {
  background-color: #fbbf24;
}

:global(.trace-status-idle) {
  background-color: #cbd5e1;
}

:global(.trace-detail-value-default) {
  color: #475569;
}

:global(.trace-detail-value-success) {
  color: #059669;
}

:global(.trace-detail-value-error) {
  color: #dc2626;
}

:global(.trace-detail-value-warning) {
  color: #d97706;
}

:global(.trace-detail-value-primary) {
  color: #2563eb;
}

:global(.trace-detail-value-node) {
  color: #334155;
}

:global(.trace-node-type-root) {
  background-color: #e0e7ff;
  color: #4338ca;
}

:global(.trace-node-type-user-ttft) {
  background-color: #ffe4e6;
  color: #be123c;
}

:global(.trace-node-type-llm-ttft) {
  background-color: #d1fae5;
  color: #047857;
}

:global(.trace-node-type-llm-provider) {
  background-color: #ffedd5;
  color: #c2410c;
}

:global(.trace-node-type-llm-routing) {
  background-color: #fef3c7;
  color: #b45309;
}

:global(.trace-node-type-guidance) {
  background-color: #ede9fe;
  color: #6d28d9;
}

:global(.trace-node-type-intent) {
  background-color: #e0f2fe;
  color: #0369a1;
}

:global(.trace-node-type-rewrite) {
  background-color: #ccfbf1;
  color: #0f766e;
}

:global(.trace-node-type-retrieval) {
  background-color: #dbeafe;
  color: #1d4ed8;
}

:global(.trace-node-type-title) {
  background-color: #f5f5f4;
  color: #44403c;
}

:global(.trace-node-type-mcp) {
  background-color: #cffafe;
  color: #0e7490;
}

:global(.trace-node-type-default) {
  background-color: #f1f5f9;
  color: #475569;
}
</style>
