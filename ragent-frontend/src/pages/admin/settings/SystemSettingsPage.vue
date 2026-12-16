<script setup lang="ts">
defineOptions({
  name: 'SystemSettingsPage',
  inheritAttrs: false
})
import { createVNode, createTextVNode, Fragment, defineComponent, computed, shallowRef } from 'vue'
import type { LucideIcon } from 'lucide-vue-next'
import type { VNodeChild } from 'vue'
import { refSetter, mountEffect } from '@/composables/component'
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Cpu,
  Database,
  Globe,
  HardDrive,
  KeyRound,
  Minus,
  RefreshCw,
  Share2
} from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button.vue'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table.vue'
import type {
  AgentSettings,
  ModelGroup,
  RetrievalChannel,
  SystemSettings
} from '@/services/settingsService'
import { getSystemSettings } from '@/services/settingsService'
import { cn } from '@/lib/utils'
import { getErrorMessage } from '@/utils/error'
type Tone = 'cyan' | 'emerald' | 'indigo' | 'amber' | 'sky' | 'slate'

// 选型值到展示文案的映射，未知取值原样透出
const ENGINE_CAPTIONS: Record<string, string> = {
  workflow: '工作流编排管线',
  agent: 'ReAct 主智能体'
}
const VECTOR_CAPTIONS: Record<string, string> = {
  pg: 'PostgreSQL · pgvector',
  milvus: 'Milvus'
}

// 通道行空间紧凑，用短名
const VECTOR_SHORT_CAPTIONS: Record<string, string> = {
  pg: 'pgvector',
  milvus: 'Milvus'
}
const KEYWORD_CAPTIONS: Record<string, string> = {
  none: '未接入',
  es: 'Elasticsearch'
}
const GRAPH_CAPTIONS: Record<string, string> = {
  none: '未接入',
  lightrag: 'LightRAG'
}
const STORAGE_CAPTIONS: Record<string, string> = {
  s3: 'S3 兼容（rustfs / minio）',
  oss: '阿里云 OSS'
}
function formatBytes(bytes: number): string {
  const mb = bytes / 1024 / 1024
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB`
  }
  return `${Math.round(mb)} MB`
}
function formatDurationMs(ms: number): string {
  if (ms < 1000) return `${ms} ms`
  if (ms % 60000 === 0) return `${ms / 60000} min`
  const seconds = ms / 1000
  return `${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)} s`
}
function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)}%`
}
const Section = defineComponent(
  (
    componentProps: {
      title: string
      hint?: string
      children?: VNodeChild
    },
    { slots: componentSlots }
  ) => {
    return () => {
      return createVNode(
        'section',
        {
          class: 'settings-section'
        },
        [
          createVNode(
            'div',
            {
              class: 'settings-section-head'
            },
            [
              createVNode(
                'h2',
                {
                  class: 'settings-section-title'
                },
                [componentProps.title]
              ),
              componentProps.hint
                ? createVNode(
                    'span',
                    {
                      class: 'settings-section-hint'
                    },
                    [componentProps.hint]
                  )
                : null
            ]
          ),
          componentSlots.default?.()
        ]
      )
    }
  },
  {
    name: 'Section',
    inheritAttrs: false,
    props: ['title', 'hint']
  }
)
const StateTag = defineComponent(
  (componentProps: { on: boolean; onText?: string; offText?: string; tone?: 'indigo' | 'violet' }) => {
    const toneClass = computed(() =>
      componentProps.on ? (componentProps.tone ? `is-${componentProps.tone}` : 'is-on') : 'is-off'
    )
    return () => {
      return createVNode(
        'span',
        {
          class: cn('settings-tag', toneClass.value)
        },
        [
          componentProps.on
            ? componentProps.onText === undefined
              ? '启用'
              : componentProps.onText
            : componentProps.offText === undefined
              ? '未启用'
              : componentProps.offText
        ]
      )
    }
  },
  {
    name: 'StateTag',
    inheritAttrs: false,
    props: ['on', 'onText', 'offText', 'tone']
  }
)
const KV = defineComponent(
  (componentProps: { label: string; value: VNodeChild; mono?: boolean }) => {
    return () => {
      return createVNode(
        'div',
        {
          class: 'settings-kv'
        },
        [
          createVNode(
            'span',
            {
              class: 'settings-kv-label'
            },
            [componentProps.label]
          ),
          createVNode(
            'div',
            {
              class: cn('settings-kv-value', componentProps.mono && 'system-settings-section')
            },
            [componentProps.value]
          )
        ]
      )
    }
  },
  {
    name: 'KV',
    inheritAttrs: false,
    props: ['label', 'value', 'mono']
  }
)
const AgentRuntimeSection = defineComponent(
  (componentProps: { settings: AgentSettings }) => {
    const _derived = computed(() => componentProps.settings)
    const trimEnabled = computed(() => _derived.value.memory.evictableTools.length > 0)
    const chars = (value: number) => `${value.toLocaleString('zh-CN')} 字符`
    return () => {
      return createVNode(
        Section,
        {
          title: '主 Agent',
          hint: '主模型、执行限制与会话记忆'
        },
        {
          default: () => [
            createVNode(
              'div',
              {
                class: 'system-settings-grid'
              },
              [
                createVNode(
                  'div',
                  {
                    class: 'settings-card'
                  },
                  [
                    createVNode(
                      'div',
                      {
                        class: 'settings-card-title'
                      },
                      [createTextVNode('模型与执行')]
                    ),
                    createVNode(
                      'div',
                      {
                        class: 'settings-kv-grid'
                      },
                      [
                        createVNode(
                          KV,
                          {
                            label: '供应商',
                            value: _derived.value.chat.provider,
                            mono: true
                          },
                          null
                        ),
                        createVNode(
                          KV,
                          {
                            label: '主模型',
                            value: _derived.value.chat.model,
                            mono: true
                          },
                          null
                        ),
                        _derived.value.chat.reasoningEffort
                          ? createVNode(KV, {
                              label: '推理强度',
                              value: _derived.value.chat.reasoningEffort,
                              mono: true
                            })
                          : null,
                        typeof componentProps.settings.skillResident === 'boolean'
                          ? createVNode(KV, {
                              label: '技能常驻',
                              value: createVNode(StateTag, { on: componentProps.settings.skillResident })
                            })
                          : null,
                        createVNode(
                          KV,
                          {
                            label: 'ReAct 循环上限',
                            value: componentProps.settings.maxIters,
                            mono: true
                          },
                          null
                        ),
                        createVNode(
                          KV,
                          {
                            label: '模型调用尝试次数（含首次）',
                            value: componentProps.settings.maxRetries,
                            mono: true
                          },
                          null
                        ),
                        createVNode(
                          KV,
                          {
                            label: '每用户并发会话上限',
                            value: componentProps.settings.maxConcurrentRunsPerUser,
                            mono: true
                          },
                          null
                        ),
                        createVNode(
                          KV,
                          {
                            label: 'SSE 超时',
                            value: formatDurationMs(componentProps.settings.sseTimeoutMs)
                          },
                          null
                        ),
                        createVNode(
                          KV,
                          {
                            label: 'Agent 链路追踪',
                            value: createVNode(
                              StateTag,
                              {
                                on: componentProps.settings.traceEnabled
                              },
                              null
                            )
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
                    class: 'settings-card'
                  },
                  [
                    createVNode(
                      'div',
                      {
                        class: 'settings-card-title'
                      },
                      [createTextVNode('上下文与裁剪')]
                    ),
                    createVNode(
                      'div',
                      {
                        class: 'settings-kv-grid'
                      },
                      [
                        createVNode(
                          KV,
                          {
                            label: '会话上下文预算',
                            value: chars(_derived.value.memory.contextWindowChars)
                          },
                          null
                        ),
                        createVNode(
                          KV,
                          {
                            label: '旧工具结果裁剪',
                            value: createVNode(
                              StateTag,
                              {
                                on: trimEnabled.value
                              },
                              null
                            )
                          },
                          null
                        ),
                        trimEnabled.value
                          ? createVNode(
                              KV,
                              {
                                label: '裁剪触发阈值',
                                value: chars(_derived.value.memory.trimTriggerChars)
                              },
                              null
                            )
                          : null,
                        createVNode(
                          'div',
                          {
                            class: 'system-settings-section-2'
                          },
                          [
                            createVNode(
                              KV,
                              {
                                label: '允许裁剪的工具',
                                value: _derived.value.memory.evictableTools.join('、') || '无',
                                mono: true
                              },
                              null
                            )
                          ]
                        )
                      ]
                    ),
                    createVNode(
                      'p',
                      {
                        class: 'settings-scope-note system-settings-text'
                      },
                      [createTextVNode('预算按字符计，不等同于模型 Token 窗口；触发阈值由当前预算派生')]
                    )
                  ]
                ),
                createVNode(
                  'div',
                  {
                    class: 'settings-card'
                  },
                  [
                    createVNode(
                      'div',
                      {
                        class: 'settings-card-title'
                      },
                      [createTextVNode('摘要与长期记忆')]
                    ),
                    createVNode(
                      'div',
                      {
                        class: 'settings-kv-grid'
                      },
                      [
                        createVNode(
                          KV,
                          {
                            label: '历史摘要压缩',
                            value: createVNode(
                              StateTag,
                              {
                                on: _derived.value.memory.summaryEnabled
                              },
                              null
                            )
                          },
                          null
                        ),
                        createVNode(
                          KV,
                          {
                            label: '跨会话长期记忆',
                            value: createVNode(
                              StateTag,
                              {
                                on: _derived.value.memory.longTermEnabled
                              },
                              null
                            )
                          },
                          null
                        ),
                        _derived.value.memory.summaryEnabled
                          ? createVNode(Fragment, null, [
                              createVNode(
                                KV,
                                {
                                  label: '摘要触发阈值',
                                  value: chars(_derived.value.memory.compactTriggerChars)
                                },
                                null
                              ),
                              createVNode(
                                KV,
                                {
                                  label: '近期原文保留量',
                                  value: chars(_derived.value.memory.keepRecentChars)
                                },
                                null
                              ),
                              createVNode(
                                KV,
                                {
                                  label: '摘要目标长度',
                                  value: chars(_derived.value.memory.summaryTargetChars)
                                },
                                null
                              )
                            ])
                          : null
                      ]
                    )
                  ]
                )
              ]
            )
          ]
        }
      )
    }
  },
  {
    name: 'AgentRuntimeSection',
    inheritAttrs: false,
    props: ['settings']
  }
)
const ArchCard = defineComponent(
  (componentProps: {
    icon: LucideIcon
    tone: Tone
    label: string
    value: string
    caption: string
    off?: boolean
  }) => {
    return () => {
      return createVNode(
        'div',
        {
          class: cn('settings-arch-card', componentProps.off && 'is-off')
        },
        [
          createVNode(
            'span',
            {
              class: cn('settings-icon', componentProps.off ? 'is-slate' : `is-${componentProps.tone}`)
            },
            [
              createVNode(
                componentProps.icon,
                {
                  class: 'system-settings-arch-card'
                },
                null
              )
            ]
          ),
          createVNode(
            'div',
            {
              class: 'system-settings-section-3'
            },
            [
              createVNode(
                'div',
                {
                  class: 'settings-arch-label'
                },
                [componentProps.label]
              ),
              createVNode(
                'div',
                {
                  class: 'settings-arch-value'
                },
                [componentProps.value]
              ),
              createVNode(
                'div',
                {
                  class: 'settings-arch-caption'
                },
                [componentProps.caption]
              )
            ]
          )
        ]
      )
    }
  },
  {
    name: 'ArchCard',
    inheritAttrs: false,
    props: ['icon', 'tone', 'label', 'value', 'caption', 'off']
  }
)
const ChannelRow = defineComponent(
  (componentProps: {
    icon: LucideIcon
    tone: Tone
    name: string
    meta: string
    channel: RetrievalChannel
    backendMissing?: boolean
  }) => {
    return () => {
      return createVNode(
        'div',
        {
          class: cn('settings-channel', !componentProps.channel.enabled && 'is-off')
        },
        [
          createVNode(
            'span',
            {
              class: cn(
                'settings-icon system-settings-marker',
                componentProps.channel.enabled ? `is-${componentProps.tone}` : 'is-slate'
              )
            },
            [
              createVNode(
                componentProps.icon,
                {
                  class: 'system-settings-channel-row'
                },
                null
              )
            ]
          ),
          createVNode(
            'div',
            {
              class: 'system-settings-section-4'
            },
            [
              createVNode(
                'div',
                {
                  class: 'settings-channel-name'
                },
                [componentProps.name]
              ),
              createVNode(
                'div',
                {
                  class: 'settings-channel-meta system-settings-section-5',
                  title: componentProps.meta
                },
                [componentProps.meta]
              )
            ]
          ),
          createVNode(
            'span',
            {
              class: 'settings-channel-weight'
            },
            [createTextVNode('权重 '), componentProps.channel.weight.toFixed(1)]
          ),
          componentProps.channel.enabled && componentProps.backendMissing
            ? createVNode(
                'span',
                {
                  class: 'settings-tag system-settings-label'
                },
                [createTextVNode('后端未接入')]
              )
            : createVNode(
                StateTag,
                {
                  on: componentProps.channel.enabled
                },
                null
              )
        ]
      )
    }
  },
  {
    name: 'ChannelRow',
    inheritAttrs: false,
    props: ['icon', 'tone', 'name', 'meta', 'channel', 'backendMissing']
  }
)
const FunnelStage = defineComponent(
  (componentProps: {
    step: VNodeChild
    value: string
    unit?: string
    keyName: string
    ratio: number
    final?: boolean
  }) => {
    return () => {
      return createVNode(
        'div',
        {
          class: cn('settings-funnel-stage', componentProps.final && 'is-final')
        },
        [
          createVNode(
            'div',
            {
              class: 'settings-funnel-step'
            },
            [componentProps.step]
          ),
          createVNode(
            'div',
            {
              class: 'settings-funnel-value'
            },
            [
              componentProps.value,
              componentProps.unit
                ? createVNode(
                    'span',
                    {
                      class: 'settings-funnel-unit'
                    },
                    [componentProps.unit]
                  )
                : null
            ]
          ),
          createVNode(
            'div',
            {
              class: 'settings-funnel-track'
            },
            [
              createVNode(
                'div',
                {
                  class: 'settings-funnel-bar',
                  style: {
                    width: `${Math.round(Math.min(1, Math.max(0.08, componentProps.ratio)) * 100)}%`
                  }
                },
                null
              )
            ]
          ),
          createVNode(
            'code',
            {
              class: 'settings-funnel-key'
            },
            [componentProps.keyName]
          )
        ]
      )
    }
  },
  {
    name: 'FunnelStage',
    inheritAttrs: false,
    props: ['step', 'value', 'unit', 'keyName', 'ratio', 'final']
  }
)
const FunnelArrow = defineComponent(
  (componentProps: any) => {
    return () => {
      return createVNode(
        'div',
        {
          class: 'settings-funnel-arrow'
        },
        [
          createVNode(
            ChevronRight,
            {
              class: 'system-settings-chevron-right'
            },
            null
          ),
          createVNode(
            ChevronDown,
            {
              class: 'system-settings-chevron-down'
            },
            null
          )
        ]
      )
    }
  },
  {
    name: 'FunnelArrow',
    inheritAttrs: false,
    props: []
  }
)
const FeaturePill = defineComponent(
  (componentProps: { label: string; keyName: string; on: boolean }) => {
    return () => {
      return createVNode(
        'span',
        {
          class: cn('settings-feature', !componentProps.on && 'is-off')
        },
        [
          componentProps.on
            ? createVNode(
                Check,
                {
                  class: 'system-settings-check'
                },
                null
              )
            : createVNode(
                Minus,
                {
                  class: 'system-settings-minus'
                },
                null
              ),
          componentProps.label,
          createVNode(
            'code',
            {
              class: 'settings-feature-key'
            },
            [componentProps.keyName]
          )
        ]
      )
    }
  },
  {
    name: 'FeaturePill',
    inheritAttrs: false,
    props: ['label', 'keyName', 'on']
  }
)
const TierChain = defineComponent(
  (componentProps: { candidates: string[]; timeoutMs?: number | null }) => {
    return () => {
      return createVNode(Fragment, null, [
        createVNode(
          'div',
          {
            class: 'settings-tier-chain'
          },
          [
            componentProps.candidates.map((id, index) =>
              createVNode(
                'span',
                {
                  key: id,
                  class: 'system-settings-marker-2'
                },
                [
                  index > 0
                    ? createVNode(
                        ChevronRight,
                        {
                          class: 'system-settings-chevron-right-2'
                        },
                        null
                      )
                    : null,
                  createVNode(
                    'span',
                    {
                      class: cn('settings-chip', index === 0 && 'is-primary')
                    },
                    [id]
                  )
                ]
              )
            )
          ]
        ),
        createVNode(
          'span',
          {
            class: 'settings-tier-timeout'
          },
          [
            componentProps.timeoutMs != null
              ? `超时 ${formatDurationMs(componentProps.timeoutMs)} / 候选`
              : '不限时'
          ]
        )
      ])
    }
  },
  {
    name: 'TierChain',
    inheritAttrs: false,
    props: ['candidates', 'timeoutMs']
  }
) // embedding/rerank/vlm 共用的候选表，按需展示维度与优先级列
const ModelCandidatesCard = defineComponent(
  (componentProps: {
    title: string
    group: ModelGroup
    showDimension?: boolean
    showPriority?: boolean
  }) => {
    return () => {
      return createVNode(
        'div',
        {
          class: 'settings-card'
        },
        [
          createVNode(
            'div',
            {
              class: 'settings-card-title'
            },
            [
              componentProps.title,
              componentProps.group.defaultModel
                ? createVNode(
                    'span',
                    {
                      class: 'settings-card-title-hint'
                    },
                    [
                      createTextVNode('默认 '),
                      createVNode(
                        'code',
                        {
                          class: 'system-settings-code'
                        },
                        [componentProps.group.defaultModel]
                      )
                    ]
                  )
                : null
            ]
          ),
          createVNode(Table, null, {
            default: () => [
              createVNode(TableHeader, null, {
                default: () => [
                  createVNode(TableRow, null, {
                    default: () => [
                      createVNode(TableHead, null, {
                        default: () => ['ID']
                      }),
                      createVNode(TableHead, null, {
                        default: () => ['Provider']
                      }),
                      createVNode(TableHead, null, {
                        default: () => ['Model']
                      }),
                      componentProps.showDimension
                        ? createVNode(
                            TableHead,
                            {
                              className: 'system-settings-table-head'
                            },
                            {
                              default: () => ['维度']
                            }
                          )
                        : null,
                      componentProps.showPriority
                        ? createVNode(
                            TableHead,
                            {
                              className: 'system-settings-table-head'
                            },
                            {
                              default: () => ['优先级']
                            }
                          )
                        : null
                    ]
                  })
                ]
              }),
              createVNode(TableBody, null, {
                default: () => [
                  (componentProps.group.candidates ?? []).map((item) =>
                    createVNode(
                      TableRow,
                      {
                        key: item.id
                      },
                      {
                        default: () => [
                          createVNode(
                            TableCell,
                            {
                              className: 'system-settings-table-cell'
                            },
                            {
                              default: () => [
                                createVNode(
                                  'span',
                                  {
                                    class: 'system-settings-marker-3'
                                  },
                                  [
                                    item.id,
                                    item.id === componentProps.group.defaultModel
                                      ? createVNode(
                                          StateTag,
                                          {
                                            on: true,
                                            tone: 'indigo',
                                            onText: '默认'
                                          },
                                          null
                                        )
                                      : null
                                  ]
                                )
                              ]
                            }
                          ),
                          createVNode(
                            TableCell,
                            {
                              className: 'system-settings-table-cell-2'
                            },
                            {
                              default: () => [item.provider]
                            }
                          ),
                          createVNode(
                            TableCell,
                            {
                              className: 'system-settings-table-cell-3'
                            },
                            {
                              default: () => [item.model]
                            }
                          ),
                          componentProps.showDimension
                            ? createVNode(
                                TableCell,
                                {
                                  className: 'system-settings-table-cell-4'
                                },
                                {
                                  default: () => [item.dimension ?? '—']
                                }
                              )
                            : null,
                          componentProps.showPriority
                            ? createVNode(
                                TableCell,
                                {
                                  className: 'system-settings-table-cell-4'
                                },
                                {
                                  default: () => [item.priority ?? '—']
                                }
                              )
                            : null
                        ]
                      }
                    )
                  )
                ]
              })
            ]
          })
        ]
      )
    }
  },
  {
    name: 'ModelCandidatesCard',
    inheritAttrs: false,
    props: ['title', 'group', 'showDimension', 'showPriority']
  }
)
const LoadingSkeleton = defineComponent(
  (componentProps: any) => {
    return () => {
      return createVNode(
        'div',
        {
          class: 'admin-page'
        },
        [
          createVNode(
            'div',
            {
              class: 'admin-page-header'
            },
            [
              createVNode('div', null, [
                createVNode(
                  'h1',
                  {
                    class: 'admin-page-title'
                  },
                  [createTextVNode('系统配置')]
                ),
                createVNode(
                  'p',
                  {
                    class: 'admin-page-subtitle'
                  },
                  [createTextVNode('当前进程配置的只读视图')]
                )
              ])
            ]
          ),
          createVNode(
            'div',
            {
              class: 'settings-arch-grid'
            },
            [
              Array.from({
                length: 5
              }).map((_, index) =>
                createVNode(
                  'div',
                  {
                    key: index,
                    class: 'system-settings-section-6'
                  },
                  null
                )
              )
            ]
          ),
          createVNode(
            'div',
            {
              class: 'system-settings-section-7'
            },
            null
          ),
          createVNode(
            'div',
            {
              class: 'system-settings-section-8'
            },
            null
          )
        ]
      )
    }
  },
  {
    name: 'LoadingSkeleton',
    inheritAttrs: false,
    props: []
  }
)
const settings = shallowRef<SystemSettings | null>(null),
  setSettings = refSetter(settings)
const loading = shallowRef(true),
  setLoading = refSetter(loading)
const refreshing = shallowRef(false),
  setRefreshing = refSetter(refreshing)
const loadSettings = async (silent = false) => {
  const setBusy = silent ? setRefreshing : setLoading
  try {
    setBusy(true)
    const data = await getSystemSettings()
    setSettings(data)
  } catch (error) {
    toast.error(getErrorMessage(error, '加载系统配置失败'))
    console.error(error)
  } finally {
    setBusy(false)
  }
}
mountEffect(() => {
  loadSettings()
})
const isAgent = computed(() => settings.value!.engine.type === 'agent')
const keywordMissing = computed(() => settings.value!.backends.keyword.type === 'none')
const graphMissing = computed(() => settings.value!.backends.graph.type === 'none')
const enabledChannelCount = computed(
  () =>
    [
      settings.value!.rag.search.channels.vector.enabled,
      settings.value!.rag.search.channels.keyword.enabled,
      settings.value!.rag.search.channels.graph.enabled,
      settings.value!.rag.search.channels.webSearch.enabled
    ].filter(Boolean).length
)
const fusionPool = computed(
  () => Math.max(1, enabledChannelCount.value) * settings.value!.rag.search.recallBudget
)
const rerankLimit = computed(() => settings.value!.rag.search.fusion.rerankCandidateLimit)
const providers = computed(() => Object.entries(settings.value!.ai.providers ?? {}))
const tiers = computed(() => Object.entries(settings.value!.ai.chat.tiers ?? {}))
const vlm = computed(() =>
  settings.value!.ai.vlm && settings.value!.ai.vlm.candidates?.length ? settings.value!.ai.vlm : null
)
</script>

<template>
  <template v-if="loading">
    <LoadingSkeleton />
  </template>
  <template v-else-if="!settings">
    <div class="admin-page">
      <div class="settings-card system-settings-stack">
        <AlertCircle class="system-settings-alert-circle" />
        <p class="system-settings-text-2">配置加载失败，请检查后端服务是否可用</p>
        <Button variant="outline" size="sm" @click="() => loadSettings()">重新加载</Button>
      </div>
    </div>
  </template>
  <template v-else>
    <div class="admin-page">
      <div class="admin-page-header">
        <div>
          <h1 class="admin-page-title">系统配置</h1>
          <p class="admin-page-subtitle"
            >当前进程配置的只读视图，包含配置文件与启动参数；修改后需重启服务</p
          >
        </div>
        <div class="admin-page-actions">
          <Button variant="outline" size="sm" @click="() => loadSettings(true)" :disabled="refreshing">
            <RefreshCw :class="cn('system-settings-refresh-cw', refreshing && 'system-settings-refresh-cw-2')" />
            刷新
          </Button>
        </div>
      </div>
      <Section title="架构选型" hint="引擎与四类后端组件，切换需修改 yaml 并重启">
        <div class="settings-arch-grid">
          <ArchCard
            :icon="Cpu"
            tone="cyan"
            label="执行引擎"
            :value="settings!.engine.type"
            :caption="ENGINE_CAPTIONS[settings!.engine.type] ?? '自定义档位'"
          />
          <ArchCard
            :icon="Database"
            tone="indigo"
            label="向量库"
            :value="settings!.backends.vector.type"
            :caption="VECTOR_CAPTIONS[settings!.backends.vector.type] ?? settings!.backends.vector.type"
          />
          <ArchCard
            :icon="KeyRound"
            tone="amber"
            label="关键词引擎"
            :value="settings!.backends.keyword.type"
            :caption="KEYWORD_CAPTIONS[settings!.backends.keyword.type] ?? settings!.backends.keyword.type"
            :off="keywordMissing"
          />
          <ArchCard
            :icon="Share2"
            tone="emerald"
            label="知识图谱"
            :value="settings!.backends.graph.type"
            :caption="GRAPH_CAPTIONS[settings!.backends.graph.type] ?? settings!.backends.graph.type"
            :off="graphMissing"
          />
          <ArchCard
            :icon="HardDrive"
            tone="sky"
            label="对象存储"
            :value="settings!.backends.storage.type"
            :caption="STORAGE_CAPTIONS[settings!.backends.storage.type] ?? settings!.backends.storage.type"
          />
        </div>
      </Section>
      <template v-if="isAgent">
        <template v-if="settings!.agent">
          <AgentRuntimeSection :settings="settings!.agent" />
        </template>
        <template v-else>
          <div class="settings-card system-settings-section-9">主 Agent 配置未返回，请检查后端版本</div>
        </template>
      </template>
      <Section
        title="检索管线"
        :hint="`${enabledChannelCount} / 4 通道启用 · 单通道超时 ${formatDurationMs(settings!.rag.search.channels.timeoutMs)}`"
      >
        <div class="settings-card">
          <div class="settings-pipeline">
            <div>
              <div class="settings-subhead">
                检索通道
                <span class="settings-subhead-hint">rag.search.channels</span>
              </div>
              <div class="settings-channel-list">
                <ChannelRow
                  :icon="Database"
                  tone="indigo"
                  name="向量检索"
                  :meta="
                    VECTOR_SHORT_CAPTIONS[settings!.backends.vector.type] ?? settings!.backends.vector.type
                  "
                  :channel="settings!.rag.search.channels.vector"
                />
                <ChannelRow
                  :icon="KeyRound"
                  tone="amber"
                  name="关键词检索"
                  :meta="
                    keywordMissing ? '后端未接入' : `Elasticsearch · ${settings!.backends.keyword.index}`
                  "
                  :channel="settings!.rag.search.channels.keyword"
                  :backendMissing="keywordMissing"
                />
                <ChannelRow
                  :icon="Share2"
                  tone="emerald"
                  name="图谱检索"
                  :meta="graphMissing ? '后端未接入' : `LightRAG · ${settings!.backends.graph.queryMode}`"
                  :channel="settings!.rag.search.channels.graph"
                  :backendMissing="graphMissing"
                />
                <ChannelRow
                  :icon="Globe"
                  tone="sky"
                  name="联网检索"
                  :meta="
                    settings!.rag.search.channels.webSearch.apiKeyConfigured
                      ? `You.com · 每次 ${settings!.rag.search.channels.webSearch.count} 条`
                      : 'API Key 未配置'
                  "
                  :channel="settings!.rag.search.channels.webSearch"
                />
              </div>
            </div>
            <div>
              <div class="settings-subhead">
                收窄漏斗（召回 → 融合 → 精排 → 上下文）
                <span class="settings-subhead-hint">单调收窄，启动时校验</span>
              </div>
              <div class="settings-funnel">
                <FunnelStage
                  step="多路召回"
                  :value="String(settings!.rag.search.recallBudget)"
                  unit="条 / 通道"
                  keyName="recall-budget"
                  :ratio="1"
                />
                <FunnelArrow />
                <FunnelStage
                  :step="
                    createVNode('span', { class: 'system-settings-marker-3' }, [
                      settings!.rag.search.fusion.strategy.toUpperCase(),
                      createTextVNode(' 融合')
                    ])
                  "
                  :value="`k=${settings!.rag.search.fusion.rrfK}`"
                  keyName="fusion.rrf-k"
                  :ratio="1"
                />
                <FunnelArrow />
                <FunnelStage
                  :step="
                    createVNode('span', { class: 'system-settings-marker-3' }, [
                      createTextVNode('Rerank 精排'),
                      !settings!.rag.features.rerank ? createVNode(StateTag, { on: false }, null) : null
                    ])
                  "
                  :value="rerankLimit > 0 ? `≤ ${rerankLimit}` : '全量'"
                  :unit="rerankLimit > 0 ? '条候选' : undefined"
                  keyName="rerank-candidate-limit"
                  :ratio="rerankLimit > 0 ? rerankLimit / fusionPool : 1"
                />
                <FunnelArrow />
                <FunnelStage
                  step="进入上下文"
                  :value="String(settings!.rag.search.defaultTopK)"
                  unit="条"
                  keyName="default-top-k"
                  :ratio="settings!.rag.search.defaultTopK / fusionPool"
                  :final="true"
                />
              </div>
              <div class="settings-scope">
                <KV
                  label="意图分下限"
                  :value="settings!.rag.search.scope.minIntentScore.toFixed(2)"
                  :mono="true"
                />
                <KV
                  label="收窄置信阈值"
                  :value="settings!.rag.search.scope.confidenceThreshold.toFixed(2)"
                  :mono="true"
                />
                <KV
                  label="补充路配额"
                  :value="formatPercent(settings!.rag.search.scope.supplementRatio)"
                  :mono="true"
                />
                <p class="settings-scope-note"
                  >检索作用域（rag.search.scope）：知识库意图最高分达到阈值时收窄到命中库，并按配额给未命中库留保底名额；低于阈值退化为全库检索</p
                >
              </div>
            </div>
          </div>
          <div class="settings-feature-row">
            <FeaturePill
              label="查询改写"
              keyName="query-rewrite"
              :on="settings!.rag.features.queryRewrite"
            />
            <FeaturePill label="Rerank 精排" keyName="rerank" :on="settings!.rag.features.rerank" />
            <template v-if="!isAgent">
              <FeaturePill label="行内引用" keyName="citation" :on="settings!.rag.features.citation" />
            </template>
            <FeaturePill
              label="上下文富化"
              keyName="context-enrich"
              :on="settings!.rag.features.contextEnrich"
            />
            <template v-if="!isAgent">
              <FeaturePill label="RAG 链路追踪" keyName="trace" :on="settings!.rag.features.trace" />
            </template>
          </div>
        </div>
      </Section>
      <Section
        title="模型服务"
        :hint="`${providers.length} 个 Provider · ${settings!.ai.chat.candidates?.length ?? 0} 个 Chat 候选`"
      >
        <div class="settings-card">
          <div class="settings-card-title">
            {{ isAgent ? '检索与内部任务 Chat 路由' : 'Workflow 与内部任务 Chat 路由' }}
            <span class="settings-card-title-hint">{{ '默认 ' }}<code class="system-settings-code">{{ settings!.ai.chat.defaultTier ?? '—' }}</code><span class="system-settings-label-2">|</span>{{ '深度思考 ' }}<code class="system-settings-code">{{ settings!.ai.chat.deepThinkingTier ?? '—' }}</code>
            </span>
          </div>
          <p class="settings-scope-note system-settings-text-3"
            >ai.chat 供检索应答及内部模型任务使用{{
              isAgent ? '；主 Agent 使用上方独立配置的单模型' : '，同时供 Workflow 对话使用'
            }}</p
          >
          <div class="system-settings-stack-2">
            <div v-for="[name, tier] in tiers" :key="name" class="settings-tier">
              <span class="settings-tier-name">
                {{ name }}
                <template v-if="name === settings!.ai.chat.defaultTier">
                  <StateTag :on="true" tone="indigo" onText="默认" />
                </template>
                <template v-if="name === settings!.ai.chat.deepThinkingTier">
                  <StateTag :on="true" tone="violet" onText="深度思考" />
                </template>
              </span>
              <TierChain :candidates="tier.candidates ?? []" :timeoutMs="tier.timeoutMs" />
            </div>
          </div>
          <div class="system-settings-section-10">
            <div class="settings-subhead">
              候选注册表
              <span class="settings-subhead-hint">档位内从左到右依次故障转移</span>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead className="system-settings-table-head-2">深度思考</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="item in settings!.ai.chat.candidates ?? []" :key="item.id">
                  <TableCell className="system-settings-table-cell">{{
                    item.id
                  }}</TableCell>
                  <TableCell className="system-settings-table-cell-2">{{ item.provider }}</TableCell>
                  <TableCell className="system-settings-table-cell-3">{{ item.model }}</TableCell>
                  <TableCell>
                    <template v-if="item.supportsThinking">
                      <StateTag :on="true" tone="violet" onText="支持" />
                    </template>
                    <template v-else>
                      <span class="system-settings-label-3">—</span>
                    </template>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </div>
        <div class="system-settings-grid-2">
          <ModelCandidatesCard
            title="Embedding 模型"
            :group="settings!.ai.embedding"
            :showDimension="true"
            :showPriority="true"
          />
          <div class="system-settings-stack-3">
            <ModelCandidatesCard title="Rerank 模型" :group="settings!.ai.rerank" :showPriority="true" />
            <template v-if="vlm">
              <ModelCandidatesCard title="视觉模型（VLM）" :group="vlm" />
            </template>
          </div>
        </div>
        <div class="system-settings-grid-3">
          <div class="settings-card system-settings-section-11">
            <div class="settings-card-title">模型服务提供方</div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Provider</TableHead>
                  <TableHead>URL</TableHead>
                  <TableHead>API Key</TableHead>
                  <TableHead>Endpoints</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="[name, provider] in providers" :key="name">
                  <TableCell className="system-settings-table-cell-5">{{ name }}</TableCell>
                  <TableCell className="system-settings-table-cell-3">{{ provider.url }}</TableCell>
                  <TableCell className="system-settings-table-cell-6">{{
                    provider.apiKey ?? '—'
                  }}</TableCell>
                  <TableCell>
                    <div class="system-settings-row">
                      <span
                        v-for="key in Object.keys(provider.endpoints ?? {})"
                        :key="key"
                        class="settings-chip"
                        >{{ key }}</span
                      >
                    </div>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
          <div class="settings-card">
            <div class="settings-card-title">调度与流式</div>
            <div class="system-settings-stack-4">
              <KV label="熔断失败阈值" :value="`${settings!.ai.selection.failureThreshold} 次`" />
              <KV label="熔断恢复时长" :value="formatDurationMs(settings!.ai.selection.openDurationMs)" />
              <KV label="流式分片大小" :value="`${settings!.ai.stream.messageChunkSize} 字符`" />
            </div>
          </div>
        </div>
      </Section>
      <Section
        title="基础设施与资源限额"
        :hint="isAgent ? '向量空间、存储与上传' : '向量空间、Workflow 会话与资源限制'"
      >
        <div class="system-settings-grid-4">
          <div class="settings-card">
            <div class="settings-card-title">向量空间</div>
            <div class="settings-kv-grid">
              <KV label="Collection" :value="settings!.rag.default.collectionName" :mono="true" />
              <KV label="向量维度" :value="settings!.rag.default.dimension" :mono="true" />
              <KV label="相似度度量" :value="settings!.rag.default.metricType" :mono="true" />
            </div>
          </div>
          <template v-if="!isAgent">
            <div class="settings-card">
              <div class="settings-card-title">
                Workflow 会话记忆
                <span class="settings-card-title-hint">
                  <StateTag
                    :on="settings!.rag.memory.summaryEnabled"
                    onText="摘要压缩启用"
                    offText="摘要压缩关闭"
                  />
                </span>
              </div>
              <div class="settings-kv-grid">
                <KV label="SSE 超时" :value="formatDurationMs(settings!.rag.default.sseTimeoutMs)" />
                <KV label="历史保留轮数" :value="`${settings!.rag.memory.historyKeepTurns} 轮`" />
                <KV label="摘要起始轮数" :value="`第 ${settings!.rag.memory.summaryStartTurns} 轮`" />
                <KV label="摘要长度上限" :value="`${settings!.rag.memory.summaryMaxChars} 字`" />
                <KV label="会话标题上限" :value="`${settings!.rag.memory.titleMaxLength} 字`" />
              </div>
            </div>
          </template>
          <template v-if="!isAgent">
            <div class="settings-card">
              <div class="settings-card-title">
                Workflow 全局限流
                <span class="settings-card-title-hint">
                  <StateTag :on="settings!.rag.rateLimit.global.enabled" />
                </span>
              </div>
              <div class="settings-kv-grid">
                <KV label="最大并发" :value="settings!.rag.rateLimit.global.maxConcurrent" :mono="true" />
                <KV label="最长等待" :value="`${settings!.rag.rateLimit.global.maxWaitSeconds} s`" />
                <KV label="租约时长" :value="`${settings!.rag.rateLimit.global.leaseSeconds} s`" />
                <KV
                  label="轮询间隔"
                  :value="formatDurationMs(settings!.rag.rateLimit.global.pollIntervalMs)"
                />
              </div>
            </div>
          </template>
          <div class="settings-card">
            <div class="settings-card-title">对象存储</div>
            <div class="settings-kv-grid">
              <div class="system-settings-section-2">
                <KV label="Endpoint" :value="settings!.backends.storage.endpoint ?? '—'" :mono="true" />
              </div>
              <div class="system-settings-section-2">
                <KV label="公网基址" :value="settings!.backends.storage.publicUrl ?? '—'" :mono="true" />
              </div>
              <KV label="知识库桶（私有）" :value="settings!.backends.storage.kbBucket" :mono="true" />
              <KV label="资产桶（公共读）" :value="settings!.backends.storage.assetBucket" :mono="true" />
            </div>
          </div>
          <template v-if="!keywordMissing">
            <div class="settings-card">
              <div class="settings-card-title">Elasticsearch</div>
              <div class="settings-kv-grid">
                <KV label="地址" :value="settings!.backends.keyword.uris ?? '—'" :mono="true" />
                <KV label="共享索引" :value="settings!.backends.keyword.index ?? '—'" :mono="true" />
                <KV label="写入分词器" :value="settings!.backends.keyword.analyzer ?? '—'" :mono="true" />
                <KV
                  label="查询分词器"
                  :value="settings!.backends.keyword.searchAnalyzer ?? '—'"
                  :mono="true"
                />
              </div>
            </div>
          </template>
          <template v-if="!graphMissing">
            <div class="settings-card">
              <div class="settings-card-title">LightRAG</div>
              <div class="settings-kv-grid">
                <KV label="服务地址" :value="settings!.backends.graph.baseUrl ?? '—'" :mono="true" />
                <KV label="查询模式" :value="settings!.backends.graph.queryMode ?? '—'" :mono="true" />
                <KV
                  label="Embedding 模型"
                  :value="settings!.backends.graph.embeddingModel || '—'"
                  :mono="true"
                />
              </div>
            </div>
          </template>
          <div class="settings-card">
            <div class="settings-card-title">上传限额</div>
            <div class="settings-kv-grid">
              <KV label="单文件上限" :value="formatBytes(settings!.upload.maxFileSize)" />
              <KV label="单请求上限" :value="formatBytes(settings!.upload.maxRequestSize)" />
            </div>
          </div>
        </div>
      </Section>
    </div>
  </template>
</template>

<style scoped>
:global(.system-settings-section) {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
}

:global(.system-settings-grid) {
  display: grid;
  grid-template-columns: repeat(1, minmax(0, 1fr));
  align-items: flex-start;
  gap: 1rem;
}

:global(.system-settings-text) {
  margin-top: 1rem;
}

:global(.system-settings-arch-card) {
  height: 18px;
  width: 18px;
}

:global(.system-settings-section-3) {
  min-width: 0px;
}

:global(.system-settings-marker) {
  height: 2rem;
  width: 2rem;
}

:global(.system-settings-channel-row) {
  height: 1rem;
  width: 1rem;
}

:global(.system-settings-section-4) {
  min-width: 0px;
  flex: 1 1 0%;
}

:global(.system-settings-section-5) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:global(.system-settings-label) {
  flex-shrink: 0;
  --tw-bg-opacity: 1;
  background-color: rgb(255 251 235 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(217 119 6 / var(--tw-text-opacity, 1));
}

:global(.system-settings-chevron-right) {
  display: none;
  height: 1rem;
  width: 1rem;
}

:global(.system-settings-chevron-down) {
  height: 1rem;
  width: 1rem;
}

:global(.system-settings-check) {
  height: 0.875rem;
  width: 0.875rem;
  --tw-text-opacity: 1;
  color: rgb(16 185 129 / var(--tw-text-opacity, 1));
}

:global(.system-settings-minus) {
  height: 0.875rem;
  width: 0.875rem;
}

:global(.system-settings-marker-2) {
  display: contents;
}

:global(.system-settings-chevron-right-2) {
  height: 0.75rem;
  width: 0.75rem;
  --tw-text-opacity: 1;
  color: rgb(203 213 225 / var(--tw-text-opacity, 1));
}

:global(.system-settings-code) {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:global(.system-settings-table-head) {
  width: 80px;
  white-space: nowrap;
}

:global(.system-settings-table-cell) {
  white-space: nowrap;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
}

:global(.system-settings-marker-3) {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
}

:global(.system-settings-table-cell-2) {
  font-size: 0.75rem;
  line-height: 1rem;
}

:global(.system-settings-table-cell-3) {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:global(.system-settings-table-cell-4) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:global(.system-settings-section-6) {
  height: 88px;
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  border-radius: 0.75rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  background-color: rgb(241 245 249 / 0.7);
}

:global(.system-settings-section-7) {
  height: 18rem;
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  border-radius: 0.75rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  background-color: rgb(241 245 249 / 0.7);
}

:global(.system-settings-section-8) {
  height: 14rem;
  animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  border-radius: 0.75rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  background-color: rgb(241 245 249 / 0.7);
}

:where(.system-settings-stack):is(.system-settings-stack) {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  padding-top: 3rem;
  padding-bottom: 3rem;
  text-align: center;
}

:where(.system-settings-alert-circle):is(.system-settings-alert-circle) {
  height: 2rem;
  width: 2rem;
  --tw-text-opacity: 1;
  color: rgb(203 213 225 / var(--tw-text-opacity, 1));
}

:where(.system-settings-text-2):is(.system-settings-text-2) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:where(.system-settings-refresh-cw):is(.system-settings-refresh-cw) {
  margin-right: 0.375rem;
  height: 0.875rem;
  width: 0.875rem;
}

:where(.system-settings-refresh-cw-2):is(.system-settings-refresh-cw-2) {
  animation: spin 1s linear infinite;
}

:where(.system-settings-section-9):is(.system-settings-section-9) {
  --tw-text-opacity: 1;
  color: rgb(180 83 9 / var(--tw-text-opacity, 1));
}

:where(.system-settings-label-2):is(.system-settings-label-2) {
  margin-left: 0.375rem;
  margin-right: 0.375rem;
  --tw-text-opacity: 1;
  color: rgb(226 232 240 / var(--tw-text-opacity, 1));
}

:where(.system-settings-text-3):is(.system-settings-text-3) {
  margin-bottom: 1rem;
}

:where(.system-settings-stack-2):is(.system-settings-stack-2) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:where(.system-settings-section-10):is(.system-settings-section-10) {
  margin-top: 1.25rem;
}

:where(.system-settings-table-head-2):is(.system-settings-table-head-2) {
  width: 100px;
  white-space: nowrap;
}

:where(.system-settings-label-3):is(.system-settings-label-3) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(203 213 225 / var(--tw-text-opacity, 1));
}

:where(.system-settings-grid-2):is(.system-settings-grid-2) {
  display: grid;
  grid-template-columns: repeat(1, minmax(0, 1fr));
  align-items: flex-start;
  gap: 1rem;
}

:where(.system-settings-stack-3):is(.system-settings-stack-3) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:where(.system-settings-grid-3):is(.system-settings-grid-3) {
  display: grid;
  grid-template-columns: repeat(1, minmax(0, 1fr));
  gap: 1rem;
}

:where(.system-settings-table-cell-5):is(.system-settings-table-cell-5) {
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
}

:where(.system-settings-table-cell-6):is(.system-settings-table-cell-6) {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:where(.system-settings-row):is(.system-settings-row) {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

:where(.system-settings-stack-4):is(.system-settings-stack-4) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.75rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.75rem * var(--tw-space-y-reverse));
}

:where(.system-settings-grid-4):is(.system-settings-grid-4) {
  display: grid;
  grid-template-columns: repeat(1, minmax(0, 1fr));
  gap: 1rem;
}

@media (min-width: 640px) {
  :global(.system-settings-section-2) {
    grid-column: span 2 / span 2;
  }
}

@media (min-width: 768px) {
  :global(.system-settings-chevron-right) {
    display: block;
  }
}

@media (min-width: 768px) {
  :global(.system-settings-chevron-down) {
    display: none;
  }
}

@media (min-width: 768px) {
  :where(.system-settings-grid-4):is(.system-settings-grid-4) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1280px) {
  :global(.system-settings-grid) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 1280px) {
  :where(.system-settings-grid-2):is(.system-settings-grid-2) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1280px) {
  :where(.system-settings-grid-3):is(.system-settings-grid-3) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 1280px) {
  :where(.system-settings-section-11):is(.system-settings-section-11) {
    grid-column: span 2 / span 2;
  }
}

@media (min-width: 1280px) {
  :where(.system-settings-grid-4):is(.system-settings-grid-4) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@keyframes pulse {
    50% {
        opacity: .5
    }
}

@keyframes spin {
    to {
        transform: rotate(360deg)
    }
}
</style>
