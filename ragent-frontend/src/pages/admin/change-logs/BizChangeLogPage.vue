<script setup lang="ts">
defineOptions({
  name: 'BizChangeLogPage',
  inheritAttrs: false
})
import { createVNode, type VNode, createTextVNode, defineComponent, computed, shallowRef } from 'vue'
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import {
  Boxes,
  Check,
  Copy,
  Database,
  Eye,
  FileText,
  ListChecks,
  MessagesSquare,
  Network,
  Orbit,
  ScrollText,
  Search,
  ShieldCheck,
  Sparkles,
  Tags,
  User,
  Workflow,
  XCircle,
  type LucideIcon
} from 'lucide-vue-next'
import { Prism as SyntaxHighlighter } from '@/components/markdown/syntax-highlighter'
import { oneLight } from '@/components/markdown/syntax-highlighter'
import { toast } from 'vue-sonner'
import RelativeTime from '@/components/common/RelativeTime.vue'
import { Badge } from '@/components/ui/badge.vue'
import { Button } from '@/components/ui/button.vue'
import { Card, CardContent } from '@/components/ui/card.vue'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog.vue'
import { Input } from '@/components/ui/input.vue'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.vue'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table.vue'
import { cn } from '@/lib/utils'
import {
  getBizChangeLog,
  getBizChangeLogsPage,
  type BizChangeLog,
  type PageResult
} from '@/services/bizChangeLogService'
import { getErrorMessage } from '@/utils/error'
const PAGE_SIZE_OPTIONS = [10, 20, 50]
const ALL_VALUE = '__all__'
const FILTER_SELECT_TRIGGER_CLASS =
  'biz-change-log-appearance'
const FILTER_INPUT_CLASS =
  'biz-change-log-appearance-2'
const pad2 = (value: number) => String(value).padStart(2, '0')
const toDateInput = (date: Date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`

// 默认查询最近一个月的数据
const defaultDateRange = () => {
  const end = new Date()
  const begin = new Date()
  begin.setMonth(begin.getMonth() - 1)
  return {
    beginTime: toDateInput(begin),
    endTime: toDateInput(end)
  }
}
const createDefaultFilters = () => ({
  bizType: '',
  operationType: '',
  success: '',
  bizId: '',
  operatorName: '',
  ...defaultDateRange()
})
const SUCCESS_OPTIONS = [
  {
    value: 'true',
    label: '成功'
  },
  {
    value: 'false',
    label: '失败'
  }
]
const BIZ_TYPE_OPTIONS = [
  {
    value: 'AGENT_PROFILE',
    label: '智能体'
  },
  {
    value: 'AGENT_SKILL',
    label: '技能'
  },
  {
    value: 'KNOWLEDGE_BASE',
    label: '知识库'
  },
  {
    value: 'KNOWLEDGE_DOCUMENT',
    label: '文档'
  },
  {
    value: 'KNOWLEDGE_CHUNK',
    label: '文档分块'
  },
  {
    value: 'INGESTION_PIPELINE',
    label: '数据通道'
  },
  {
    value: 'INGESTION_TASK',
    label: '采集任务'
  },
  {
    value: 'INTENT_TREE',
    label: '意图树'
  },
  {
    value: 'QUERY_TERM_MAPPING',
    label: '关键词映射'
  },
  {
    value: 'SAMPLE_QUESTION',
    label: '示例问题'
  },
  {
    value: 'USER',
    label: '用户'
  }
]
const OPERATION_OPTIONS = [
  {
    value: 'CREATE',
    label: '新增'
  },
  {
    value: 'UPDATE',
    label: '修改'
  },
  {
    value: 'DELETE',
    label: '删除'
  },
  {
    value: 'ENABLE',
    label: '启用'
  },
  {
    value: 'DISABLE',
    label: '禁用'
  },
  {
    value: 'RUN',
    label: '执行'
  }
]
type DetailTab = 'diff' | 'before' | 'after' | 'context'
type DiffItem = {
  field?: string
  before?: unknown
  after?: unknown
}
const labelOf = (
  options: {
    value: string
    label: string
  }[],
  value?: string | null
) => {
  return options.find((item) => item.value === value)?.label || value || '-'
}
const parseJson = (value?: string | null): unknown => {
  if (!value) return null
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

// 业务类型的图标与配色，让业务列更有辨识度也更大气
const BIZ_TYPE_META: Record<
  string,
  {
    icon: LucideIcon
    className: string
  }
> = {
  // 跟 AgentAvatar 的 orbit-indigo 预设对齐，别单独挑图标和配色
  AGENT_PROFILE: {
    icon: Orbit,
    className: 'biz-change-log-appearance-3'
  },
  // 技能挂在智能体名下，取 AgentAvatar 的 sparkles-violet 预设，与智能体的靛蓝同族又能分开
  AGENT_SKILL: {
    icon: Sparkles,
    className: 'biz-change-log-appearance-4'
  },
  KNOWLEDGE_BASE: {
    icon: Database,
    className: 'biz-change-log-appearance-5'
  },
  KNOWLEDGE_DOCUMENT: {
    icon: FileText,
    className: 'biz-change-log-appearance-6'
  },
  KNOWLEDGE_CHUNK: {
    icon: Boxes,
    className: 'biz-change-log-appearance-7'
  },
  INGESTION_PIPELINE: {
    icon: Workflow,
    className: 'biz-change-log-appearance-8'
  },
  INGESTION_TASK: {
    icon: ListChecks,
    className: 'biz-change-log-appearance-9'
  },
  INTENT_TREE: {
    icon: Network,
    className: 'biz-change-log-appearance-10'
  },
  QUERY_TERM_MAPPING: {
    icon: Tags,
    className: 'biz-change-log-appearance-11'
  },
  SAMPLE_QUESTION: {
    icon: MessagesSquare,
    className: 'biz-change-log-appearance-12'
  },
  USER: {
    icon: User,
    className: 'biz-change-log-appearance-13'
  }
}

// 操作类型使用语义化配色，与结果列的圆点样式区分开
const operationBadgeClass = (operationType?: string | null) => {
  switch (operationType) {
    case 'CREATE':
    case 'ENABLE':
      return 'biz-change-log-operation-badge'
    case 'UPDATE':
      return 'biz-change-log-operation-badge-2'
    case 'DELETE':
      return 'biz-change-log-operation-badge-3'
    case 'DISABLE':
      return 'biz-change-log-operation-badge-4'
    case 'RUN':
      return 'biz-change-log-operation-badge-5'
    default:
      return 'biz-change-log-operation-badge-6'
  }
}
const BizTypeCell = defineComponent(
  (componentProps: { bizType?: string | null }) => {
    const meta = computed(
      () =>
        (componentProps.bizType && BIZ_TYPE_META[componentProps.bizType]) || {
          icon: Boxes,
          className: 'biz-change-log-meta'
        }
    )
    const Icon = computed(() => meta.value.icon)
    return () => {
      return createVNode(
        'div',
        {
          class: 'biz-change-log-row'
        },
        [
          createVNode(
            'span',
            {
              class: cn(
                'biz-change-log-marker',
                meta.value.className
              )
            },
            [
              createVNode(
                Icon.value,
                {
                  class: 'biz-change-log-biz-type-cell'
                },
                null
              )
            ]
          ),
          createVNode(
            'span',
            {
              class: 'biz-change-log-label'
            },
            [labelOf(BIZ_TYPE_OPTIONS, componentProps.bizType)]
          )
        ]
      )
    }
  },
  {
    name: 'BizTypeCell',
    inheritAttrs: false,
    props: ['bizType']
  }
) // 尝试把「看起来像 JSON 的字符串」解析成对象/数组，只认 {} 与 []，避免把 "123"、"true" 这类误判
const parseEmbeddedJson = (value: string): unknown | undefined => {
  const trimmed = value.trim()
  if (trimmed.length < 2) return undefined
  const first = trimmed[0]
  const last = trimmed[trimmed.length - 1]
  if (!((first === '{' && last === '}') || (first === '[' && last === ']'))) {
    return undefined
  }
  try {
    const parsed = JSON.parse(trimmed)
    return parsed !== null && typeof parsed === 'object' ? parsed : undefined
  } catch {
    return undefined
  }
}

// 字段值本身是 JSON 字符串时先解出来，统一按结构渲染
const normalizeJsonValue = (value: unknown): unknown => {
  if (typeof value === 'string') {
    const embedded = parseEmbeddedJson(value)
    return embedded === undefined ? value : embedded
  }
  return value
}

// 是否需要独占一块缩进展开（非空对象/数组）
const isExpandable = (value: unknown): boolean =>
  value !== null &&
  typeof value === 'object' &&
  (Array.isArray(value) ? value.length > 0 : Object.keys(value).length > 0)

// 按 JSON 值类型着色的标量渲染
const JsonScalar = defineComponent(
  (componentProps: { value: unknown }) => {
    return () => {
      if (componentProps.value === null || componentProps.value === undefined) {
        return createVNode(
          'span',
          {
            class: 'biz-change-log-label-2'
          },
          [createTextVNode('null')]
        )
      }
      if (typeof componentProps.value === 'string') {
        return createVNode(
          'span',
          {
            class: 'biz-change-log-label-3'
          },
          [componentProps.value === '' ? '""' : componentProps.value]
        )
      }
      if (typeof componentProps.value === 'number') {
        return createVNode(
          'span',
          {
            class: 'biz-change-log-label-4'
          },
          [componentProps.value]
        )
      }
      if (typeof componentProps.value === 'boolean') {
        return createVNode(
          'span',
          {
            class: 'biz-change-log-label-5'
          },
          [String(componentProps.value)]
        )
      }
      return createVNode(
        'span',
        {
          class: 'biz-change-log-label-6'
        },
        [String(componentProps.value)]
      )
    }
  },
  {
    name: 'JsonScalar',
    inheritAttrs: false,
    props: ['value']
  }
) // 常规 JSON 树渲染，键值分明、嵌套缩进，字段里内嵌的 JSON 字符串也会递归展开
const JsonView = defineComponent(
  (componentProps: { data: unknown }) => {
    const value = computed(() => normalizeJsonValue(componentProps.data))
    return (): VNode => {
      if (value.value === null || typeof value.value !== 'object') {
        return createVNode(
          JsonScalar,
          {
            value: value.value
          },
          null
        )
      }
      if (Array.isArray(value.value)) {
        if (value.value.length === 0) {
          return createVNode(
            'span',
            {
              class: 'biz-change-log-label-7'
            },
            [createTextVNode('[]')]
          )
        }
        return createVNode(
          'div',
          {
            class: 'biz-change-log-stack'
          },
          [
            value.value.map((item, index) =>
              createVNode(
                'div',
                {
                  key: index,
                  class: 'biz-change-log-row-2'
                },
                [
                  createVNode(
                    'span',
                    {
                      class: 'biz-change-log-label-8'
                    },
                    [index]
                  ),
                  createVNode(
                    'div',
                    {
                      class: 'biz-change-log-section'
                    },
                    [
                      createVNode(
                        JsonView,
                        {
                          data: item
                        },
                        null
                      )
                    ]
                  )
                ]
              )
            )
          ]
        )
      }
      const entries = computed(() => Object.entries(value.value as Record<string, unknown>))
      if (entries.value.length === 0) {
        return createVNode(
          'span',
          {
            class: 'biz-change-log-label-7'
          },
          ['{}']
        )
      }
      return createVNode(
        'div',
        {
          class: 'biz-change-log-stack-2'
        },
        [
          entries.value.map(([key, val]) => {
            const nested = isExpandable(normalizeJsonValue(val))
            return createVNode(
              'div',
              {
                key: key,
                class: nested ? 'biz-change-log-stack-3' : 'biz-change-log-row-2'
              },
              [
                createVNode(
                  'span',
                  {
                    class: 'biz-change-log-label-9'
                  },
                  [key]
                ),
                createVNode(
                  'div',
                  {
                    class: nested ? 'biz-change-log-section-2' : 'biz-change-log-section'
                  },
                  [
                    createVNode(
                      JsonView,
                      {
                        data: val
                      },
                      null
                    )
                  ]
                )
              ]
            )
          })
        ]
      )
    }
  },
  {
    name: 'JsonView',
    inheritAttrs: false,
    props: ['data']
  }
)
const ChangeDiffTable = defineComponent(
  (componentProps: { detail: BizChangeLog | null }) => {
    const diffItems = computed(() => {
      const parsed = parseJson(componentProps.detail?.changeDiff) as DiffItem[] | null
      return Array.isArray(parsed) ? parsed : []
    })
    return () => {
      if (!componentProps.detail) {
        return createVNode(
          'div',
          {
            class: 'biz-change-log-section-3'
          },
          [createTextVNode('请选择一条日志')]
        )
      }
      if (diffItems.value.length === 0) {
        return createVNode(
          'div',
          {
            class: 'biz-change-log-section-3'
          },
          [createTextVNode('没有字段差异')]
        )
      }
      return createVNode(
        'div',
        {
          class: 'biz-change-log-content'
        },
        [
          createVNode(
            Table,
            {
              className: 'biz-change-log-table'
            },
            {
              default: () => [
                createVNode(TableHeader, null, {
                  default: () => [
                    createVNode(TableRow, null, {
                      default: () => [
                        createVNode(
                          TableHead,
                          {
                            className: 'biz-change-log-table-head'
                          },
                          {
                            default: () => ['字段']
                          }
                        ),
                        createVNode(TableHead, null, {
                          default: () => ['变更前']
                        }),
                        createVNode(TableHead, null, {
                          default: () => ['变更后']
                        })
                      ]
                    })
                  ]
                }),
                createVNode(TableBody, null, {
                  default: () => [
                    diffItems.value.map((item, index) =>
                      createVNode(
                        TableRow,
                        {
                          key: `${item.field || 'field'}-${index}`
                        },
                        {
                          default: () => [
                            createVNode(
                              TableCell,
                              {
                                className: 'biz-change-log-table-cell'
                              },
                              {
                                default: () => [item.field || '/']
                              }
                            ),
                            createVNode(
                              TableCell,
                              {
                                className: 'biz-change-log-table-cell-2'
                              },
                              {
                                default: () => [
                                  createVNode(
                                    JsonView,
                                    {
                                      data: item.before
                                    },
                                    null
                                  )
                                ]
                              }
                            ),
                            createVNode(
                              TableCell,
                              {
                                className: 'biz-change-log-table-cell-2'
                              },
                              {
                                default: () => [
                                  createVNode(
                                    JsonView,
                                    {
                                      data: item.after
                                    },
                                    null
                                  )
                                ]
                              }
                            )
                          ]
                        }
                      )
                    )
                  ]
                })
              ]
            }
          )
        ]
      )
    }
  },
  {
    name: 'ChangeDiffTable',
    inheritAttrs: false,
    props: ['detail']
  }
) // 一键复制按钮，成功后短暂切换为对勾，风格对齐聊天区代码块的复制交互
const CopyButton = defineComponent(
  (componentProps: { value: string; label?: string }) => {
    const copied = shallowRef(false),
      setCopied = refSetter(copied)
    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(componentProps.value)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      } catch {
        setCopied(false)
      }
    }
    return () => {
      return createVNode(
        Button,
        {
          variant: 'ghost',
          size: 'sm',
          onClick: handleCopy,
          title: componentProps.label === undefined ? '复制' : componentProps.label,
          'aria-label': componentProps.label === undefined ? '复制' : componentProps.label,
          className: 'biz-change-log-button'
        },
        {
          default: () => [
            copied.value
              ? createVNode(
                  Check,
                  {
                    class: 'biz-change-log-check'
                  },
                  null
                )
              : createVNode(
                  Copy,
                  {
                    class: 'biz-change-log-copy'
                  },
                  null
                ),
            copied.value ? '已复制' : componentProps.label === undefined ? '复制' : componentProps.label
          ]
        }
      )
    }
  },
  {
    name: 'CopyButton',
    inheritAttrs: false,
    props: ['value', 'label']
  }
) // 人类可读的字节体积
const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// 变更前/后快照渲染成可整段复制的原始 JSON：语法高亮 + 行号，方便复制出去协助排查
const JsonCodeBlock = defineComponent(
  (componentProps: { value?: string | null }) => {
    const text = computed(() => {
      const parsed = parseJson(componentProps.value)
      if (parsed === null || parsed === undefined || parsed === '') return ''
      return typeof parsed === 'string' ? parsed : JSON.stringify(parsed, null, 2)
    })
    return () => {
      if (!text.value) {
        return createVNode(
          'div',
          {
            class:
              'biz-change-log-section-4'
          },
          [createTextVNode('暂无快照数据')]
        )
      }
      const lineCount = computed(() => text.value.split('\n').length)
      const byteSize = computed(() => new Blob([text.value]).size)
      return createVNode(
        'div',
        {
          class: 'biz-change-log-content-2'
        },
        [
          createVNode(
            'div',
            {
              class: 'biz-change-log-section-5'
            },
            [
              createVNode(
                'span',
                {
                  class: 'biz-change-log-label-10'
                },
                [
                  '{}',
                  createTextVNode(' JSON \xB7 '),
                  lineCount.value,
                  createTextVNode(' 行 · '),
                  formatBytes(byteSize.value)
                ]
              ),
              createVNode(
                CopyButton,
                {
                  value: text.value
                },
                null
              )
            ]
          ),
          createVNode(
            'div',
            {
              class: 'biz-change-log-content-3'
            },
            [
              createVNode(
                SyntaxHighlighter,
                {
                  language: 'json',
                  theme: oneLight,
                  PreTag: 'div',
                  showLineNumbers: true,
                  customStyle: {
                    margin: 0,
                    padding: '0.75rem 1rem',
                    background: 'transparent',
                    fontSize: '13px',
                    lineHeight: '1.5'
                  },
                  codeTagProps: {
                    style: {
                      background: 'transparent'
                    }
                  },
                  lineNumberStyle: {
                    minWidth: '2.5em',
                    color: '#cbd5e1'
                  }
                },
                {
                  default: () => [text.value]
                }
              )
            ]
          )
        ]
      )
    }
  },
  {
    name: 'JsonCodeBlock',
    inheritAttrs: false,
    props: ['value']
  }
)
const ContextPanel = defineComponent(
  (componentProps: { detail: BizChangeLog | null }) => {
    return () => {
      const detail = componentProps.detail
      if (!detail) return null
      const rows = computed(() => [
        ['业务类型', labelOf(BIZ_TYPE_OPTIONS, detail.bizType)],
        ['业务 ID', detail.bizId],
        ['操作类型', labelOf(OPERATION_OPTIONS, detail.operationType)],
        ['操作人', detail.operatorName || detail.operatorId || '-'],
        ['角色', detail.operatorRole || '-'],
        ['IP', detail.ip || '-'],
        ['类名', detail.className || '-'],
        ['方法', detail.methodName || '-'],
        ['User-Agent', detail.userAgent || '-']
      ])
      return createVNode(
        'div',
        {
          class: 'biz-change-log-grid'
        },
        [
          rows.value.map(([label, value]) =>
            createVNode(
              'div',
              {
                key: label,
                class: 'biz-change-log-grid-2'
              },
              [
                createVNode(
                  'span',
                  {
                    class: 'biz-change-log-label-11'
                  },
                  [label]
                ),
                createVNode(
                  'span',
                  {
                    class: 'biz-change-log-label-12'
                  },
                  [value]
                )
              ]
            )
          )
        ]
      )
    }
  },
  {
    name: 'ContextPanel',
    inheritAttrs: false,
    props: ['detail']
  }
)
const pageNo = shallowRef(1),
  setPageNo = refSetter(pageNo)
const pageSize = shallowRef(PAGE_SIZE_OPTIONS[0]),
  setPageSize = refSetter(pageSize)
const pageData = shallowRef<PageResult<BizChangeLog> | null>(null),
  setPageData = refSetter(pageData)
const loading = shallowRef(true),
  setLoading = refSetter(loading)
const detailLoading = shallowRef(false),
  setDetailLoading = refSetter(detailLoading)
const detailOpen = shallowRef(false),
  setDetailOpen = refSetter(detailOpen)
const detail = shallowRef<BizChangeLog | null>(null),
  setDetail = refSetter(detail)
const detailTab = shallowRef<DetailTab>('diff'),
  setDetailTab = refSetter(detailTab)
const filters = shallowRef(createDefaultFilters()),
  setFilters = refSetter(filters)
const query = shallowRef(filters.value),
  setQuery = refSetter(query)
const records = computed(() => pageData.value?.records || [])
const total = computed(() => pageData.value?.total || 0)
const pages = computed(() => pageData.value?.pages || 1)
const current = computed(() => pageData.value?.current || pageNo.value)
const rangeStart = computed(() => (total.value === 0 ? 0 : (current.value - 1) * pageSize.value + 1))
const rangeEnd = computed(() =>
  total.value === 0 ? 0 : Math.min((current.value - 1) * pageSize.value + records.value.length, total.value)
)
const loadData = async (currentPage = pageNo.value, nextQuery = query.value, size = pageSize.value) => {
  try {
    setLoading(true)
    const result = await getBizChangeLogsPage({
      current: currentPage,
      size,
      bizType: nextQuery.bizType || undefined,
      operationType: nextQuery.operationType || undefined,
      success: nextQuery.success === '' ? undefined : nextQuery.success === 'true',
      bizId: nextQuery.bizId.trim() || undefined,
      operatorName: nextQuery.operatorName.trim() || undefined,
      beginTime: nextQuery.beginTime ? `${nextQuery.beginTime} 00:00:00` : undefined,
      endTime: nextQuery.endTime ? `${nextQuery.endTime} 23:59:59` : undefined
    })
    setPageData(result)
  } catch (error) {
    toast.error(getErrorMessage(error, '加载变更审计日志失败'))
    console.error(error)
  } finally {
    setLoading(false)
  }
}
const handleSearch = () => {
  setPageNo(1)
  setQuery({
    ...filters.value
  })
}
const handleReset = () => {
  const next = createDefaultFilters()
  setFilters(next)
  setPageNo(1)
  setQuery(next)
}
const handleOpenDetail = async (id: string, initialTab: DetailTab = 'diff') => {
  setDetailOpen(true)
  setDetailTab(initialTab)
  setDetail(null)
  try {
    setDetailLoading(true)
    setDetail(await getBizChangeLog(id))
  } catch (error) {
    toast.error(getErrorMessage(error, '加载审计详情失败'))
    console.error(error)
  } finally {
    setDetailLoading(false)
  }
}
watchEffectWithCleanup(
  () => {
    loadData(pageNo.value, query.value, pageSize.value)
  },
  () => [loadData, pageNo.value, query.value, pageSize.value]
)
</script>

<template>
  <div class="admin-page">
    <div class="admin-page-header">
      <div>
        <h1 class="admin-page-title">变更审计</h1>
        <p class="admin-page-subtitle">查看业务数据的新增、修改、删除、启用与禁用记录</p>
      </div>
    </div>
    <div class="biz-change-log-section-6">
      <div class="biz-change-log-stack-4">
        <Select
          :modelValue="filters.bizType || ALL_VALUE"
          :onUpdate:modelValue="
            (value: string) =>
              setFilters((prev) => ({ ...prev, bizType: value === ALL_VALUE ? '' : value }))
          "
        >
          <SelectTrigger
            aria-label="业务类型筛选"
            :className="cn('biz-change-log-select-trigger', FILTER_SELECT_TRIGGER_CLASS)"
          >
            <SelectValue placeholder="全部业务" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem :value="ALL_VALUE">全部业务</SelectItem>
            <SelectItem v-for="item in BIZ_TYPE_OPTIONS" :key="item.value" :value="item.value">{{
              item.label
            }}</SelectItem>
          </SelectContent>
        </Select>
        <Select
          :modelValue="filters.operationType || ALL_VALUE"
          :onUpdate:modelValue="
            (value: string) =>
              setFilters((prev) => ({ ...prev, operationType: value === ALL_VALUE ? '' : value }))
          "
        >
          <SelectTrigger
            aria-label="操作类型筛选"
            :className="cn('biz-change-log-select-trigger-2', FILTER_SELECT_TRIGGER_CLASS)"
          >
            <SelectValue placeholder="全部操作" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem :value="ALL_VALUE">全部操作</SelectItem>
            <SelectItem v-for="item in OPERATION_OPTIONS" :key="item.value" :value="item.value">{{
              item.label
            }}</SelectItem>
          </SelectContent>
        </Select>
        <Select
          :modelValue="filters.success || ALL_VALUE"
          :onUpdate:modelValue="
            (value: string) =>
              setFilters((prev) => ({ ...prev, success: value === ALL_VALUE ? '' : value }))
          "
        >
          <SelectTrigger aria-label="结果筛选" :className="cn('biz-change-log-select-trigger-3', FILTER_SELECT_TRIGGER_CLASS)">
            <SelectValue placeholder="全部结果" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem :value="ALL_VALUE">全部结果</SelectItem>
            <SelectItem v-for="item in SUCCESS_OPTIONS" :key="item.value" :value="item.value">{{
              item.label
            }}</SelectItem>
          </SelectContent>
        </Select>
        <Input
          :className="cn('biz-change-log-input', FILTER_INPUT_CLASS)"
          :value="filters.bizId"
          :onInput="
            (event: Event) =>
              setFilters((prev) => ({ ...prev, bizId: (event.target as HTMLInputElement).value }))
          "
          :onKeydown="(event: KeyboardEvent) => event.key === 'Enter' && handleSearch()"
          placeholder="业务 ID"
        />
        <Input
          :className="cn('biz-change-log-input-2', FILTER_INPUT_CLASS)"
          :value="filters.operatorName"
          :onInput="
            (event: Event) =>
              setFilters((prev) => ({ ...prev, operatorName: (event.target as HTMLInputElement).value }))
          "
          :onKeydown="(event: KeyboardEvent) => event.key === 'Enter' && handleSearch()"
          placeholder="操作人"
        />
        <div
          class="biz-change-log-section-7"
        >
          <input
            type="date"
            :value="filters.beginTime"
            :max="filters.endTime || undefined"
            :onInput="
              (event: InputEvent) =>
                setFilters((prev) => ({ ...prev, beginTime: (event.target as HTMLInputElement).value }))
            "
            class="biz-change-log-input-3"
          />
          <span class="biz-change-log-label-13">~</span>
          <input
            type="date"
            :value="filters.endTime"
            :min="filters.beginTime || undefined"
            :onInput="
              (event: InputEvent) =>
                setFilters((prev) => ({ ...prev, endTime: (event.target as HTMLInputElement).value }))
            "
            class="biz-change-log-input-3"
          />
        </div>
        <div class="biz-change-log-row-3">
          <Button className="admin-primary-gradient biz-change-log-button-2" @click="handleSearch">
            <Search class="biz-change-log-search" />
            查询
          </Button>
          <Button variant="outline" className="biz-change-log-button-3" @click="handleReset"
            >重置</Button
          >
        </div>
      </div>
    </div>
    <Card className="biz-change-log-card">
      <CardContent className="biz-change-log-card-content">
        <template v-if="loading">
          <div class="biz-change-log-section-8">加载中...</div>
        </template>
        <template v-else>
          <template v-if="records.length === 0">
            <div class="biz-change-log-section-8">暂无变更审计日志</div>
          </template>
          <template v-else>
            <Table className="biz-change-log-table-2">
              <TableHeader>
                <TableRow>
                  <TableHead className="biz-change-log-table-head-2">业务</TableHead>
                  <TableHead className="biz-change-log-table-head-3">业务 ID</TableHead>
                  <TableHead className="biz-change-log-table-head-4">操作</TableHead>
                  <TableHead className="biz-change-log-table-head-5">描述</TableHead>
                  <TableHead className="biz-change-log-table-head-2">操作人</TableHead>
                  <TableHead className="biz-change-log-table-head-6">结果</TableHead>
                  <TableHead className="biz-change-log-table-head-7">时间</TableHead>
                  <TableHead
                    className="biz-change-log-table-head-8"
                    >详情</TableHead
                  >
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow
                  v-for="item in records"
                  :key="item.id"
                  className="group biz-change-log-table-row"
                >
                  <TableCell>
                    <BizTypeCell :bizType="item.bizType" />
                  </TableCell>
                  <TableCell className="biz-change-log-table-cell">{{ item.bizId }}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      :className="cn('biz-change-log-badge', operationBadgeClass(item.operationType))"
                      >{{ labelOf(OPERATION_OPTIONS, item.operationType) }}</Badge
                    >
                  </TableCell>
                  <TableCell
                    className="biz-change-log-table-cell-3"
                    :title="item.actionDesc || ''"
                    >{{ item.actionDesc || '-' }}</TableCell
                  >
                  <TableCell>
                    <span
                      class="biz-change-log-label-14"
                      :title="item.operatorName || item.operatorId || ''"
                      >{{ item.operatorName || item.operatorId || '-' }}</span
                    >
                  </TableCell>
                  <TableCell>
                    <span class="biz-change-log-marker-2">
                      <span
                        :class="
                          cn('biz-change-log-marker-3', item.success ? 'biz-change-log-marker-4' : 'biz-change-log-marker-5')
                        "
                      ></span>
                      <span class="biz-change-log-label-6">{{ item.success ? '成功' : '失败' }}</span>
                    </span>
                  </TableCell>
                  <TableCell>
                    <RelativeTime :value="item.createTime" />
                  </TableCell>
                  <TableCell
                    className="biz-change-log-table-cell-4"
                  >
                    <div class="biz-change-log-row-3">
                      <Button
                        size="sm"
                        variant="outline"
                        className="biz-change-log-button-4"
                        title="查看变更差异"
                        @click="() => handleOpenDetail(item.id, 'diff')"
                      >
                        <Eye class="biz-change-log-eye" />
                        详情
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="biz-change-log-button-4"
                        title="查看操作上下文"
                        @click="() => handleOpenDetail(item.id, 'context')"
                      >
                        <ScrollText class="biz-change-log-eye" />
                        上下文
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </template>
        </template>
      </CardContent>
    </Card>
    <template v-if="pageData && total > 0">
      <div class="biz-change-log-row-4">
        <span>{{ '共 ' }}{{ total }}{{ ' 条，显示 ' }}{{ rangeStart }}-{{ rangeEnd }}</span>
        <div class="biz-change-log-row-5">
          <span>每页</span>
          <Select
            :modelValue="String(pageSize)"
            :onUpdate:modelValue="
              (value: string) => {
                setPageSize(Number(value))
                setPageNo(1)
              }
            "
          >
            <SelectTrigger className="biz-change-log-select-trigger-4">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="size in PAGE_SIZE_OPTIONS" :key="size" :value="String(size)"
                >{{ size }}条</SelectItem
              >
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" @click="() => setPageNo(1)" :disabled="current <= 1"
            >首页</Button
          >
          <Button
            variant="outline"
            size="sm"
            @click="() => setPageNo((prev) => Math.max(1, prev - 1))"
            :disabled="current <= 1"
            >上一页</Button
          >
          <span>{{ current }}{{ ' / ' }}{{ pages }}</span>
          <Button
            variant="outline"
            size="sm"
            @click="() => setPageNo((prev) => Math.min(pages || 1, prev + 1))"
            :disabled="current >= pages"
            >下一页</Button
          >
          <Button
            variant="outline"
            size="sm"
            @click="() => setPageNo(pages || 1)"
            :disabled="current >= pages"
            >末页</Button
          >
        </div>
      </div>
    </template>
    <Dialog :open="detailOpen" @update:open="setDetailOpen">
      <DialogContent className="biz-change-log-dialog-content">
        <DialogHeader>
          <DialogTitle className="biz-change-log-row-3">
            <ShieldCheck class="biz-change-log-shield-check" />
            审计详情
          </DialogTitle>
          <DialogDescription>{{
            detail ? `${labelOf(BIZ_TYPE_OPTIONS, detail.bizType)} · ${detail.bizId}` : '加载变更快照'
          }}</DialogDescription>
        </DialogHeader>
        <template v-if="detailLoading">
          <div class="biz-change-log-section-9">加载中...</div>
        </template>
        <template v-else>
          <div class="biz-change-log-stack-5">
            <template v-if="detail && detail.success === false">
              <div
                class="biz-change-log-row-6"
              >
                <XCircle class="biz-change-log-xcircle" />
                <span class="biz-change-log-marker-6">{{ detail.errorMessage || '操作失败' }}</span>
              </div>
            </template>
            <div class="biz-change-log-row-7">
              <button
                v-for="tab in [
                  { key: 'diff', label: '差异' },
                  { key: 'before', label: '变更前' },
                  { key: 'after', label: '变更后' },
                  { key: 'context', label: '上下文' }
                ]"
                :key="tab.key"
                type="button"
                @click="() => setDetailTab(tab.key as DetailTab)"
                :class="
                  detailTab === tab.key
                    ? 'biz-change-log-button-5'
                    : 'biz-change-log-button-6'
                "
                >{{ tab.label }}</button
              >
            </div>
            <template v-if="detailTab === 'diff'">
              <ChangeDiffTable :detail="detail" />
            </template>
            <template v-if="detailTab === 'before'">
              <JsonCodeBlock :value="detail?.beforeSnapshot" />
            </template>
            <template v-if="detailTab === 'after'">
              <JsonCodeBlock :value="detail?.afterSnapshot" />
            </template>
            <template v-if="detailTab === 'context'">
              <ContextPanel :detail="detail" />
            </template>
          </div>
        </template>
      </DialogContent>
    </Dialog>
  </div>
</template>

<style scoped>
:where(.biz-change-log-appearance):is(.biz-change-log-appearance) {
  height: 2.5rem;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:where(.biz-change-log-appearance):is(.biz-change-log-appearance):focus {
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-offset-width: 0px;
}

:where(.biz-change-log-appearance):is(.biz-change-log-appearance):focus-visible {
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-offset-width: 0px;
}

:where(.biz-change-log-appearance):is(.biz-change-log-appearance)[data-state="open"] {
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
}

:where(.biz-change-log-appearance-2):is(.biz-change-log-appearance-2) {
  height: 2.5rem;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:where(.biz-change-log-appearance-2):is(.biz-change-log-appearance-2):focus-visible {
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-offset-width: 0px;
}

:where(.biz-change-log-appearance-3):is(.biz-change-log-appearance-3) {
  --tw-bg-opacity: 1;
  background-color: rgb(238 242 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(99 102 241 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-appearance-4):is(.biz-change-log-appearance-4) {
  --tw-bg-opacity: 1;
  background-color: rgb(245 243 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(139 92 246 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-appearance-5):is(.biz-change-log-appearance-5) {
  --tw-bg-opacity: 1;
  background-color: rgb(230 247 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(24 144 255 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-appearance-6):is(.biz-change-log-appearance-6) {
  --tw-bg-opacity: 1;
  background-color: rgb(240 245 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(47 84 235 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-appearance-7):is(.biz-change-log-appearance-7) {
  --tw-bg-opacity: 1;
  background-color: rgb(230 255 251 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(19 194 194 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-appearance-8):is(.biz-change-log-appearance-8) {
  --tw-bg-opacity: 1;
  background-color: rgb(255 247 230 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(250 140 22 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-appearance-9):is(.biz-change-log-appearance-9) {
  --tw-bg-opacity: 1;
  background-color: rgb(255 251 230 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(212 136 6 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-appearance-10):is(.biz-change-log-appearance-10) {
  --tw-bg-opacity: 1;
  background-color: rgb(249 240 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(114 46 209 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-appearance-11):is(.biz-change-log-appearance-11) {
  --tw-bg-opacity: 1;
  background-color: rgb(255 240 246 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(235 47 150 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-appearance-12):is(.biz-change-log-appearance-12) {
  --tw-bg-opacity: 1;
  background-color: rgb(246 255 237 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(82 196 26 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-appearance-13):is(.biz-change-log-appearance-13) {
  --tw-bg-opacity: 1;
  background-color: rgb(255 242 232 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(250 84 28 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-operation-badge):is(.biz-change-log-operation-badge) {
  --tw-border-opacity: 1;
  border-color: rgb(183 235 143 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(246 255 237 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(82 196 26 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-operation-badge-2):is(.biz-change-log-operation-badge-2) {
  --tw-border-opacity: 1;
  border-color: rgb(145 213 255 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(230 247 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(24 144 255 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-operation-badge-3):is(.biz-change-log-operation-badge-3) {
  --tw-border-opacity: 1;
  border-color: rgb(255 163 158 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 241 240 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(245 34 45 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-operation-badge-4):is(.biz-change-log-operation-badge-4) {
  --tw-border-opacity: 1;
  border-color: rgb(217 217 217 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(250 250 250 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(140 140 140 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-operation-badge-5):is(.biz-change-log-operation-badge-5) {
  --tw-border-opacity: 1;
  border-color: rgb(255 213 145 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 247 230 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(250 140 22 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-operation-badge-6):is(.biz-change-log-operation-badge-6) {
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-meta) {
  --tw-bg-opacity: 1;
  background-color: rgb(241 245 249 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-row) {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}

:global(.biz-change-log-marker) {
  display: flex;
  height: 2rem;
  width: 2rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 0.5rem;
}

:global(.biz-change-log-biz-type-cell) {
  height: 18px;
  width: 18px;
}

:global(.biz-change-log-label) {
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-label-2) {
  font-style: italic;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-label-3) {
  white-space: pre-wrap;
  word-break: break-all;
  --tw-text-opacity: 1;
  color: rgb(4 120 87 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-label-4) {
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-label-5) {
  --tw-text-opacity: 1;
  color: rgb(147 51 234 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-label-6) {
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-label-7) {
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-stack > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.375rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.375rem * var(--tw-space-y-reverse));
}

:global(.biz-change-log-stack) {
  border-left-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  padding-left: 0.75rem;
}

:global(.biz-change-log-row-2) {
  display: flex;
  gap: 0.5rem;
}

:global(.biz-change-log-label-8) {
  flex-shrink: 0;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-section) {
  min-width: 0px;
  flex: 1 1 0%;
}

:global(.biz-change-log-stack-2 > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.375rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.375rem * var(--tw-space-y-reverse));
}

:global(.biz-change-log-stack-3 > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.25rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.25rem * var(--tw-space-y-reverse));
}

:global(.biz-change-log-label-9) {
  flex-shrink: 0;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-section-2) {
  padding-left: 0.75rem;
}

:global(.biz-change-log-section-3) {
  padding-top: 2rem;
  padding-bottom: 2rem;
  text-align: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-content) {
  max-height: 440px;
  overflow: auto;
  border-radius: 0.5rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
}

:where(.ui-table-wrap) :deep(.biz-change-log-table) {
  min-width: 760px;
}

:global(.biz-change-log-table-head) {
  width: 220px;
}

:global(.biz-change-log-table-cell) {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-table-cell-2) {
  max-width: 260px;
  overflow-wrap: break-word;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 0.75rem;
  line-height: 1rem;
}

:global(.biz-change-log-button) {
  height: 1.75rem;
  gap: 0.375rem;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-button:hover) {
  --tw-text-opacity: 1;
  color: rgb(30 41 59 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-check) {
  height: 0.875rem;
  width: 0.875rem;
  --tw-text-opacity: 1;
  color: rgb(5 150 105 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-copy) {
  height: 0.875rem;
  width: 0.875rem;
}

:global(.biz-change-log-section-4) {
  border-radius: 0.5rem;
  border-width: 1px;
  border-style: dashed;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  padding-top: 3rem;
  padding-bottom: 3rem;
  text-align: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-content-2) {
  overflow: hidden;
  border-radius: 0.5rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
}

:global(.biz-change-log-section-5) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
}

:global(.biz-change-log-label-10) {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 11px;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-content-3) {
  max-height: 440px;
  overflow: auto;
}

:global(.biz-change-log-grid) {
  display: grid;
  gap: 0.5rem;
  border-radius: 0.5rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  padding: 1rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:global(.biz-change-log-grid-2) {
  display: grid;
  grid-template-columns: 96px 1fr;
  gap: 0.75rem;
}

:global(.biz-change-log-label-11) {
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:global(.biz-change-log-label-12) {
  min-width: 0px;
  overflow-wrap: break-word;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(30 41 59 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-section-6):is(.biz-change-log-section-6) {
  border-radius: 0.75rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding: 0.75rem;
}

:where(.biz-change-log-stack-4):is(.biz-change-log-stack-4) {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

:where(.biz-change-log-select-trigger):is(.biz-change-log-select-trigger) {
  width: 136px;
}

:where(.biz-change-log-select-trigger-2):is(.biz-change-log-select-trigger-2) {
  width: 120px;
}

:where(.biz-change-log-select-trigger-3):is(.biz-change-log-select-trigger-3) {
  width: 112px;
}

:where(.biz-change-log-input):is(.biz-change-log-input) {
  width: 188px;
}

:where(.biz-change-log-input-2):is(.biz-change-log-input-2) {
  width: 144px;
}

:where(.biz-change-log-section-7):is(.biz-change-log-section-7) {
  display: flex;
  height: 2.5rem;
  align-items: center;
  border-radius: 0.375rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.biz-change-log-section-7):is(.biz-change-log-section-7):focus-within {
  --tw-border-opacity: 1;
  border-color: rgb(203 213 225 / var(--tw-border-opacity, 1));
}

:where(.biz-change-log-input-3):is(.biz-change-log-input-3) {
  width: 116px;
  background-color: transparent;
  padding-left: 0.25rem;
  padding-right: 0.25rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-input-3):is(.biz-change-log-input-3):focus {
  outline: 2px solid transparent;
  outline-offset: 2px;
}

:where(.biz-change-log-label-13):is(.biz-change-log-label-13) {
  padding-left: 0.125rem;
  padding-right: 0.125rem;
  --tw-text-opacity: 1;
  color: rgb(203 213 225 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-row-3):is(.biz-change-log-row-3) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.biz-change-log-button-2):is(.biz-change-log-button-2) {
  height: 2.5rem;
  padding-left: 1rem;
  padding-right: 1rem;
}

:where(.biz-change-log-search):is(.biz-change-log-search) {
  margin-right: 0.375rem;
  height: 1rem;
  width: 1rem;
}

:where(.biz-change-log-button-3):is(.biz-change-log-button-3) {
  height: 2.5rem;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  padding-left: 1rem;
  padding-right: 1rem;
}

:where(.biz-change-log-card):is(.biz-change-log-card) {
  overflow: hidden;
}

:where(.biz-change-log-card-content):is(.biz-change-log-card-content) {
  padding-top: 1rem;
}

:where(.biz-change-log-section-8):is(.biz-change-log-section-8) {
  padding-top: 2.5rem;
  padding-bottom: 2.5rem;
  text-align: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.ui-table-wrap) :deep(.biz-change-log-table-2) {
  min-width: 1300px;
}

:where(.ui-table-wrap) :deep(.biz-change-log-table-2 td) {
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
}

:where(.ui-table-wrap) :deep(.biz-change-log-table-2 th) {
  height: 2.5rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
}

:where(.biz-change-log-table-head-2):is(.biz-change-log-table-head-2) {
  width: 140px;
}

:where(.biz-change-log-table-head-3):is(.biz-change-log-table-head-3) {
  width: 180px;
}

:where(.biz-change-log-table-head-4):is(.biz-change-log-table-head-4) {
  width: 100px;
}

:where(.biz-change-log-table-head-5):is(.biz-change-log-table-head-5) {
  width: 320px;
}

:where(.biz-change-log-table-head-6):is(.biz-change-log-table-head-6) {
  width: 90px;
}

:where(.biz-change-log-table-head-7):is(.biz-change-log-table-head-7) {
  width: 150px;
}

:where(.biz-change-log-table-head-8):is(.biz-change-log-table-head-8) {
  position: sticky;
  right: 0px;
  z-index: 20;
  width: 168px;
  --tw-bg-opacity: 1;
  background-color: rgb(249 250 251 / var(--tw-bg-opacity, 1));
  text-align: left;
  --tw-shadow: -1px 0 0 rgba(226,232,240,1);
  --tw-shadow-colored: -1px 0 0 var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.biz-change-log-table-row):is(.biz-change-log-table-row) {
  font-size: 13px;
}

:where(.biz-change-log-table-row):is(.biz-change-log-table-row):hover {
  --tw-bg-opacity: 1 !important;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1)) !important;
}

:where(.biz-change-log-badge):is(.biz-change-log-badge) {
  font-weight: 500;
}

:where(.biz-change-log-table-cell-3):is(.biz-change-log-table-cell-3) {
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-label-14):is(.biz-change-log-label-14) {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-marker-2):is(.biz-change-log-marker-2) {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
}

:where(.biz-change-log-marker-3):is(.biz-change-log-marker-3) {
  height: 0.375rem;
  width: 0.375rem;
  border-radius: 9999px;
}

:where(.biz-change-log-marker-4):is(.biz-change-log-marker-4) {
  --tw-bg-opacity: 1;
  background-color: rgb(82 196 26 / var(--tw-bg-opacity, 1));
}

:where(.biz-change-log-marker-5):is(.biz-change-log-marker-5) {
  --tw-bg-opacity: 1;
  background-color: rgb(245 34 45 / var(--tw-bg-opacity, 1));
}

:where(.biz-change-log-table-cell-4):is(.biz-change-log-table-cell-4) {
  position: sticky;
  right: 0px;
  z-index: 10;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  --tw-shadow: -1px 0 0 rgba(226,232,240,1);
  --tw-shadow-colored: -1px 0 0 var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

.group:hover :where(.biz-change-log-table-cell-4):is(.biz-change-log-table-cell-4) {
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
}

:where(.biz-change-log-button-4):is(.biz-change-log-button-4) {
  height: 2rem;
  padding-left: 0.625rem;
  padding-right: 0.625rem;
  font-size: 0.75rem;
  line-height: 1rem;
}

:where(.biz-change-log-eye):is(.biz-change-log-eye) {
  height: 1rem;
  width: 1rem;
}

:where(.biz-change-log-row-4):is(.biz-change-log-row-4) {
  margin-top: 1rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-row-5):is(.biz-change-log-row-5) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

:where(.biz-change-log-select-trigger-4):is(.biz-change-log-select-trigger-4) {
  height: 2rem;
  width: 92px;
}

:global(.biz-change-log-dialog-content) {
  max-height: 85vh;
  max-width: 980px;
  overflow-y: auto;
}

:where(.biz-change-log-shield-check):is(.biz-change-log-shield-check) {
  height: 1.25rem;
  width: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(99 102 241 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-section-9):is(.biz-change-log-section-9) {
  padding-top: 2.5rem;
  padding-bottom: 2.5rem;
  text-align: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-stack-5):is(.biz-change-log-stack-5) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:where(.biz-change-log-row-6):is(.biz-change-log-row-6) {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  border-radius: 0.5rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(254 202 202 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(254 242 242 / var(--tw-bg-opacity, 1));
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(185 28 28 / var(--tw-text-opacity, 1));
}

:where(.biz-change-log-xcircle):is(.biz-change-log-xcircle) {
  margin-top: 0.125rem;
  height: 1rem;
  width: 1rem;
  flex-shrink: 0;
}

:where(.biz-change-log-marker-6):is(.biz-change-log-marker-6) {
  min-width: 0px;
  overflow-wrap: break-word;
}

:where(.biz-change-log-row-7):is(.biz-change-log-row-7) {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  border-radius: 0.5rem;
  --tw-bg-opacity: 1;
  background-color: rgb(241 245 249 / var(--tw-bg-opacity, 1));
  padding: 0.25rem;
}

:where(.biz-change-log-button-5):is(.biz-change-log-button-5) {
  border-radius: 0.375rem;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(15 23 42 / var(--tw-text-opacity, 1));
  --tw-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  --tw-shadow-colored: 0 1px 2px 0 var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.biz-change-log-button-6):is(.biz-change-log-button-6) {
  border-radius: 0.375rem;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.biz-change-log-button-6):is(.biz-change-log-button-6):hover {
  --tw-text-opacity: 1;
  color: rgb(30 41 59 / var(--tw-text-opacity, 1));
}

@media (min-width: 1024px) {
  :where(.biz-change-log-stack-4):is(.biz-change-log-stack-4) {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
  }
}
</style>
