<script setup lang="ts">
defineOptions({
  name: 'IngestionPage',
  inheritAttrs: false
})
import { createTextVNode, createVNode, mergeProps, defineComponent, computed, shallowRef } from 'vue'
import { refSetter, mountEffect, watchEffectWithCleanup } from '@/composables/component'
import { useRoute, useRouter } from 'vue-router'
import { ClipboardList, FileUp, FolderKanban, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { zodResolver } from '@/composables/useForm'
import { useForm } from '@/composables/useForm'
import * as z from 'zod'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog.vue'
import { Badge } from '@/components/ui/badge.vue'
import { Button } from '@/components/ui/button.vue'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.vue'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog.vue'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from '@/components/ui/form.vue'
import { Input } from '@/components/ui/input.vue'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.vue'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table.vue'
import { Textarea } from '@/components/ui/textarea.vue'
import type {
  IngestionPipeline,
  IngestionPipelineNode,
  IngestionPipelinePayload,
  IngestionTask,
  IngestionTaskCreatePayload,
  IngestionTaskNode,
  PageResult
} from '@/services/ingestionService'
import {
  createIngestionPipeline,
  createIngestionTask,
  deleteIngestionPipeline,
  getIngestionPipeline,
  getIngestionPipelines,
  getIngestionTask,
  getIngestionTaskNodes,
  getIngestionTasks,
  updateIngestionPipeline,
  uploadIngestionTask
} from '@/services/ingestionService'
import { getSystemSettings } from '@/services/settingsService'
import { getErrorMessage } from '@/utils/error'
import RelativeTime from '@/components/common/RelativeTime.vue'
const PIPELINE_PAGE_SIZE = 10
const TASK_PAGE_SIZE = 10
const STATUS_OPTIONS = [
  {
    value: 'pending',
    label: 'pending'
  },
  {
    value: 'running',
    label: 'running'
  },
  {
    value: 'completed',
    label: 'completed'
  },
  {
    value: 'failed',
    label: 'failed'
  }
]
const SOURCE_OPTIONS = [
  {
    value: 'file',
    label: 'Local File'
  },
  {
    value: 'url',
    label: 'Remote URL'
  },
  {
    value: 'feishu',
    label: 'Feishu'
  }
]
const NODE_TYPE_OPTIONS = [
  {
    value: 'fetcher',
    label: 'fetcher'
  },
  {
    value: 'parser',
    label: 'parser'
  },
  {
    value: 'enhancer',
    label: 'enhancer'
  },
  {
    value: 'chunker',
    label: 'chunker'
  },
  {
    value: 'enricher',
    label: 'enricher'
  },
  {
    value: 'indexer',
    label: 'indexer'
  }
]
const CHUNK_STRATEGY_OPTIONS = [
  {
    value: 'fixed_size',
    label: 'fixed_size'
  },
  {
    value: 'structure_aware',
    label: 'structure_aware'
  }
]
const ENHANCER_TASK_OPTIONS = [
  {
    value: 'context_enhance',
    label: 'context_enhance'
  },
  {
    value: 'keywords',
    label: 'keywords'
  },
  {
    value: 'questions',
    label: 'questions'
  },
  {
    value: 'metadata',
    label: 'metadata'
  }
]
const ENRICHER_TASK_OPTIONS = [
  {
    value: 'keywords',
    label: 'keywords'
  },
  {
    value: 'summary',
    label: 'summary'
  },
  {
    value: 'metadata',
    label: 'metadata'
  }
]
const formatDate = (value?: string | null) => {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN')
}
const stringifyJson = (value: unknown) => {
  if (!value) return '-'
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}
const truncateJson = (value: unknown, max = 120) => {
  const raw = stringifyJson(value)
  if (raw.length <= max) return raw
  return `${raw.slice(0, max)}...`
}
const statusBadgeVariant = (status?: string | null) => {
  if (!status) return 'outline'
  const normalized = status.toLowerCase()
  if (normalized === 'completed') return 'default'
  if (normalized === 'failed') return 'destructive'
  if (normalized === 'running') return 'secondary'
  return 'outline'
}
const nodeStatusVariant = (status?: string | null) => {
  if (!status) return 'outline'
  const normalized = status.toLowerCase()
  if (normalized === 'success') return 'default'
  if (normalized === 'failed') return 'destructive'
  return 'secondary'
}
const pipelineSchema = z.object({
  name: z.string().min(1, '请输入流水线名称').max(60, '名称不能超过60个字符'),
  description: z.string().optional(),
  nodesJson: z.string().optional()
})
type PipelineFormValues = z.infer<typeof pipelineSchema>
type PipelineNodeType = 'fetcher' | 'parser' | 'enhancer' | 'chunker' | 'enricher' | 'indexer'
interface EnhancerTaskForm {
  id: string
  type: string
  systemPrompt: string
  userPromptTemplate: string
}
interface PipelineNodeForm {
  id: string
  nodeId: string
  nodeType: PipelineNodeType
  nextNodeId: string
  condition: string
  chunker: {
    strategy: string
    chunkSize: string
    overlapSize: string
    separator: string
  }
  enhancer: {
    modelId: string
    tasks: EnhancerTaskForm[]
  }
  enricher: {
    modelId: string
    attachDocumentMetadata: boolean
    tasks: EnhancerTaskForm[]
  }
  parser: {
    rulesJson: string
  }
  indexer: {
    embeddingModel: string
    metadataFields: string
  }
}
const taskSchema = z
  .object({
    pipelineId: z.string().min(1, '请选择流水线'),
    sourceType: z.string().min(1, '请选择来源类型'),
    location: z.string().optional(),
    fileName: z.string().optional(),
    credentialsJson: z.string().optional(),
    metadataJson: z.string().optional()
  })
  .superRefine((values, ctx) => {
    if (values.sourceType !== 'file' && !values.location?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['location'],
        message: '请输入来源地址'
      })
    }
  })
type TaskFormValues = z.infer<typeof taskSchema>
interface PaginationProps {
  current: number
  pages: number
  total: number
  onPrev: () => void
  onNext: () => void
}
const Pagination = defineComponent(
  (componentProps: PaginationProps) => {
    return () => {
      if (componentProps.total === 0) return null
      return createVNode(
        'div',
        {
          class: 'ingestion-row'
        },
        [
          createVNode('span', null, [createTextVNode('共 '), componentProps.total, createTextVNode(' 条')]),
          createVNode(
            'div',
            {
              class: 'ingestion-row-2'
            },
            [
              createVNode(
                Button,
                {
                  variant: 'outline',
                  size: 'sm',
                  onClick: componentProps.onPrev,
                  disabled: componentProps.current <= 1
                },
                {
                  default: () => ['上一页']
                }
              ),
              createVNode('span', null, [
                componentProps.current,
                createTextVNode(' / '),
                componentProps.pages
              ]),
              createVNode(
                Button,
                {
                  variant: 'outline',
                  size: 'sm',
                  onClick: componentProps.onNext,
                  disabled: componentProps.current >= componentProps.pages
                },
                {
                  default: () => ['下一页']
                }
              )
            ]
          )
        ]
      )
    }
  },
  {
    name: 'Pagination',
    inheritAttrs: false,
    props: ['current', 'pages', 'total', 'onPrev', 'onNext']
  }
)
interface PipelineDialogProps {
  open: boolean
  mode: 'create' | 'edit'
  pipeline: IngestionPipeline | null
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: IngestionPipelinePayload, mode: 'create' | 'edit') => Promise<void>
}
const PipelineDialog = defineComponent(
  (componentProps: PipelineDialogProps) => {
    const saving = shallowRef(false),
      setSaving = refSetter(saving)
    const nodeMode = shallowRef<'form' | 'json'>('form'),
      setNodeMode = refSetter(nodeMode)
    const nodes = shallowRef<PipelineNodeForm[]>([]),
      setNodes = refSetter(nodes)
    const defaultNodes = computed(() =>
      componentProps.pipeline?.nodes?.length ? JSON.stringify(componentProps.pipeline.nodes, null, 2) : ''
    )
    const form = computed(() =>
      useForm<PipelineFormValues>({
        resolver: zodResolver(pipelineSchema),
        defaultValues: {
          name: componentProps.pipeline?.name || '',
          description: componentProps.pipeline?.description || '',
          nodesJson: defaultNodes.value
        }
      })
    )
    const createLocalId = () => `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
    const createTask = (type: string) => ({
      id: createLocalId(),
      type,
      systemPrompt: '',
      userPromptTemplate: ''
    })
    const createNode = (nodeType: PipelineNodeType = 'fetcher'): PipelineNodeForm => ({
      id: createLocalId(),
      nodeId: '',
      nodeType,
      nextNodeId: '',
      condition: '',
      chunker: {
        strategy: 'structure_aware',
        chunkSize: '',
        overlapSize: '',
        separator: ''
      },
      enhancer: {
        modelId: '',
        tasks: []
      },
      enricher: {
        modelId: '',
        attachDocumentMetadata: true,
        tasks: []
      },
      parser: {
        rulesJson: ''
      },
      indexer: {
        embeddingModel: '',
        metadataFields: ''
      }
    })
    const mapSettingsTasks = (tasks: unknown): EnhancerTaskForm[] => {
      if (!Array.isArray(tasks)) return []
      return tasks.map((task) => ({
        id: createLocalId(),
        type: String(
          (
            task as {
              type?: string
            }
          ).type || ''
        ),
        systemPrompt: String(
          (
            task as {
              systemPrompt?: string
            }
          ).systemPrompt || ''
        ),
        userPromptTemplate: String(
          (
            task as {
              userPromptTemplate?: string
            }
          ).userPromptTemplate || ''
        )
      }))
    }
    const buildNodeForm = (node: IngestionPipelineNode): PipelineNodeForm => {
      const settings = (node.settings as Record<string, unknown>) || {}
      const rawCondition = node.condition as unknown
      const condition = rawCondition
        ? typeof rawCondition === 'string'
          ? rawCondition
          : JSON.stringify(rawCondition, null, 2)
        : ''
      const tasks = mapSettingsTasks(
        (
          settings as {
            tasks?: unknown
          }
        ).tasks
      )
      const nodeType = (node.nodeType as PipelineNodeType) || 'fetcher'
      return {
        id: createLocalId(),
        nodeId: node.nodeId || '',
        nodeType,
        nextNodeId: node.nextNodeId || '',
        condition,
        chunker: {
          strategy: String(
            (
              settings as {
                strategy?: string
              }
            ).strategy || 'structure_aware'
          ),
          chunkSize: settings.chunkSize != null ? String(settings.chunkSize) : '',
          overlapSize: settings.overlapSize != null ? String(settings.overlapSize) : '',
          separator: String(
            (
              settings as {
                separator?: string
              }
            ).separator || ''
          )
        },
        enhancer: {
          modelId: String(
            (
              settings as {
                modelId?: string
              }
            ).modelId || ''
          ),
          tasks: nodeType === 'enhancer' ? tasks : []
        },
        enricher: {
          modelId: String(
            (
              settings as {
                modelId?: string
              }
            ).modelId || ''
          ),
          attachDocumentMetadata:
            (
              settings as {
                attachDocumentMetadata?: boolean
              }
            ).attachDocumentMetadata ?? true,
          tasks: nodeType === 'enricher' ? tasks : []
        },
        parser: {
          rulesJson: Array.isArray(
            (
              settings as {
                rules?: unknown
              }
            ).rules
          )
            ? JSON.stringify(
                (
                  settings as {
                    rules?: unknown
                  }
                ).rules,
                null,
                2
              )
            : ''
        },
        indexer: {
          embeddingModel: String(
            (
              settings as {
                embeddingModel?: string
              }
            ).embeddingModel || ''
          ),
          metadataFields: Array.isArray(
            (
              settings as {
                metadataFields?: string[]
              }
            ).metadataFields
          )
            ? (
                settings as {
                  metadataFields?: string[]
                }
              ).metadataFields?.join(', ') || ''
            : ''
        }
      }
    }
    const buildNodesFromPipeline = (source?: IngestionPipelineNode[] | null) => {
      if (!source || source.length === 0) return []
      return source.map(buildNodeForm)
    }
    const parseCondition = (raw: string) => {
      const trimmed = raw.trim()
      if (!trimmed) return null
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        return JSON.parse(trimmed)
      }
      return trimmed
    }
    const parseParserRules = (raw: string) => {
      const trimmed = raw.trim()
      if (!trimmed) return null
      const parsed = JSON.parse(trimmed)
      if (Array.isArray(parsed)) {
        return {
          rules: parsed
        }
      }
      if (
        parsed &&
        typeof parsed === 'object' &&
        Array.isArray(
          (
            parsed as {
              rules?: unknown
            }
          ).rules
        )
      ) {
        return {
          rules: (
            parsed as {
              rules?: unknown
            }
          ).rules
        }
      }
      throw new Error('解析规则必须是数组或包含 rules 字段的对象')
    }
    const buildSettings = (node: PipelineNodeForm) => {
      switch (node.nodeType) {
        case 'chunker': {
          if (!node.chunker.strategy) {
            throw new Error('分块节点需要选择 strategy')
          }
          const chunkSize = node.chunker.chunkSize.trim()
          const overlapSize = node.chunker.overlapSize.trim()
          const chunkSizeValue = chunkSize ? Number(chunkSize) : undefined
          const overlapSizeValue = overlapSize ? Number(overlapSize) : undefined
          if (chunkSizeValue !== undefined && Number.isNaN(chunkSizeValue)) {
            throw new Error('chunkSize 必须是数字')
          }
          if (overlapSizeValue !== undefined && Number.isNaN(overlapSizeValue)) {
            throw new Error('overlapSize 必须是数字')
          }
          return {
            strategy: node.chunker.strategy,
            chunkSize: chunkSizeValue,
            overlapSize: overlapSizeValue,
            separator: node.chunker.separator.trim() || undefined
          }
        }
        case 'enhancer': {
          const tasks = node.enhancer.tasks
            .filter((task) => task.type)
            .map((task) => ({
              type: task.type,
              systemPrompt: task.systemPrompt.trim() || undefined,
              userPromptTemplate: task.userPromptTemplate.trim() || undefined
            }))
          const payload: Record<string, unknown> = {}
          if (node.enhancer.modelId.trim()) {
            payload.modelId = node.enhancer.modelId.trim()
          }
          if (tasks.length > 0) {
            payload.tasks = tasks
          }
          return Object.keys(payload).length ? payload : undefined
        }
        case 'enricher': {
          const tasks = node.enricher.tasks
            .filter((task) => task.type)
            .map((task) => ({
              type: task.type,
              systemPrompt: task.systemPrompt.trim() || undefined,
              userPromptTemplate: task.userPromptTemplate.trim() || undefined
            }))
          const payload: Record<string, unknown> = {
            attachDocumentMetadata: node.enricher.attachDocumentMetadata
          }
          if (node.enricher.modelId.trim()) {
            payload.modelId = node.enricher.modelId.trim()
          }
          if (tasks.length > 0) {
            payload.tasks = tasks
          }
          return payload
        }
        case 'parser': {
          if (!node.parser.rulesJson.trim()) {
            return undefined
          }
          return parseParserRules(node.parser.rulesJson)
        }
        case 'indexer': {
          const fields = node.indexer.metadataFields
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
          const payload: Record<string, unknown> = {}
          if (node.indexer.embeddingModel.trim()) {
            payload.embeddingModel = node.indexer.embeddingModel.trim()
          }
          if (fields.length > 0) {
            payload.metadataFields = fields
          }
          return Object.keys(payload).length ? payload : undefined
        }
        case 'fetcher':
        default:
          return undefined
      }
    }
    const buildNodesPayload = (sourceNodes: PipelineNodeForm[]) => {
      const result: IngestionPipelinePayload['nodes'] = []
      for (const node of sourceNodes) {
        const nodeId = node.nodeId.trim()
        if (!nodeId) {
          return {
            ok: false as const,
            message: '节点ID不能为空'
          }
        }
        if (!node.nodeType) {
          return {
            ok: false as const,
            message: '节点类型不能为空'
          }
        }
        let settings: Record<string, unknown> | undefined
        let condition: unknown
        try {
          settings = buildSettings(node) as Record<string, unknown> | undefined
          condition = parseCondition(node.condition)
        } catch (error) {
          return {
            ok: false as const,
            message: error instanceof Error ? error.message : '节点配置错误'
          }
        }
        result.push({
          nodeId,
          nodeType: node.nodeType,
          settings: settings ?? null,
          condition: condition ?? null,
          nextNodeId: node.nextNodeId.trim() || null
        })
      }
      return {
        ok: true as const,
        nodes: result
      }
    }
    const parseNodesJson = (raw: string | undefined) => {
      if (!raw || !raw.trim()) {
        return {
          ok: true as const,
          nodes: []
        }
      }
      try {
        const parsed = JSON.parse(raw)
        if (!Array.isArray(parsed)) {
          return {
            ok: false as const,
            message: '节点配置必须是JSON数组'
          }
        }
        const nodesForm = parsed.map((item) => buildNodeForm(item as IngestionPipelineNode))
        return {
          ok: true as const,
          nodes: nodesForm
        }
      } catch (error) {
        return {
          ok: false as const,
          message: '节点配置JSON格式错误'
        }
      }
    }
    const switchMode = (nextMode: 'form' | 'json') => {
      if (nextMode === nodeMode.value) return
      if (nextMode === 'json') {
        const result = buildNodesPayload(nodes.value)
        if (!result.ok) {
          toast.error(result.message)
          return
        }
        form.value.setValue('nodesJson', JSON.stringify(result.nodes, null, 2))
        setNodeMode('json')
        return
      }
      const parsed = parseNodesJson(form.value.getValues('nodesJson'))
      if (!parsed.ok) {
        toast.error(parsed.message)
        return
      }
      setNodes(parsed.nodes)
      setNodeMode('form')
    }
    const handleSubmit = async (values: PipelineFormValues) => {
      let nodesPayload: IngestionPipelinePayload['nodes'] | undefined
      if (nodeMode.value === 'json') {
        if (values.nodesJson && values.nodesJson.trim()) {
          try {
            const parsed = JSON.parse(values.nodesJson)
            if (!Array.isArray(parsed)) {
              form.value.setError('nodesJson', {
                message: '节点配置必须是JSON数组'
              })
              return
            }
            nodesPayload = parsed.map((item) => ({
              nodeId: String(item.nodeId || '').trim(),
              nodeType: String(item.nodeType || '').trim(),
              settings: item.settings ?? null,
              condition: item.condition ?? null,
              nextNodeId: item.nextNodeId ? String(item.nextNodeId) : null
            }))
            const invalid = nodesPayload.some((node) => !node.nodeId || !node.nodeType)
            if (invalid) {
              form.value.setError('nodesJson', {
                message: '每个节点必须包含 nodeId 与 nodeType'
              })
              return
            }
          } catch (error) {
            form.value.setError('nodesJson', {
              message: '节点配置JSON格式错误'
            })
            return
          }
        }
      } else {
        const result = buildNodesPayload(nodes.value)
        if (!result.ok) {
          toast.error(result.message)
          return
        }
        nodesPayload = result.nodes
      }
      setSaving(true)
      try {
        const payload: IngestionPipelinePayload = {
          name: values.name.trim(),
          description: values.description?.trim() || undefined,
          nodes: nodesPayload
        }
        await componentProps.onSubmit(payload, componentProps.mode)
      } catch (error) {
        toast.error(getErrorMessage(error, componentProps.mode === 'create' ? '创建失败' : '更新失败'))
        console.error(error)
      } finally {
        setSaving(false)
      }
    }
    watchEffectWithCleanup(
      () => {
        if (componentProps.open) {
          form.value.reset({
            name: componentProps.pipeline?.name || '',
            description: componentProps.pipeline?.description || '',
            nodesJson: defaultNodes.value
          })
          setNodes(buildNodesFromPipeline(componentProps.pipeline?.nodes))
          setNodeMode('form')
        }
      },
      () => [componentProps.open, componentProps.pipeline, defaultNodes.value, form.value]
    )
    return () => {
      return createVNode(
        Dialog,
        {
          open: componentProps.open,
          'onUpdate:open': componentProps.onOpenChange
        },
        {
          default: () => [
            createVNode(
              DialogContent,
              {
                className: 'sidebar-scroll ingestion-dialog-content'
              },
              {
                default: () => [
                  createVNode(DialogHeader, null, {
                    default: () => [
                      createVNode(DialogTitle, null, {
                        default: () => [componentProps.mode === 'create' ? '新建流水线' : '编辑流水线']
                      }),
                      createVNode(DialogDescription, null, {
                        default: () => ['配置节点顺序与处理逻辑']
                      })
                    ]
                  }),
                  createVNode(Form, form.value, {
                    default: () => [
                      createVNode(
                        'form',
                        {
                          class: 'ingestion-form',
                          onSubmit: form.value.handleSubmit(handleSubmit)
                        },
                        [
                          createVNode(
                            FormField,
                            {
                              control: form.value.control,
                              name: 'name',
                              render: ({ field }: { field: any }) =>
                                createVNode(FormItem, null, {
                                  default: () => [
                                    createVNode(FormLabel, null, {
                                      default: () => ['流水线名称']
                                    }),
                                    createVNode(FormControl, null, {
                                      default: () => [
                                        createVNode(
                                          Input,
                                          mergeProps(
                                            {
                                              placeholder: '例如：通用文档通道'
                                            },
                                            field
                                          ),
                                          null
                                        )
                                      ]
                                    }),
                                    createVNode(FormMessage, null, null)
                                  ]
                                })
                            },
                            null
                          ),
                          createVNode(
                            FormField,
                            {
                              control: form.value.control,
                              name: 'description',
                              render: ({ field }: { field: any }) =>
                                createVNode(FormItem, null, {
                                  default: () => [
                                    createVNode(FormLabel, null, {
                                      default: () => ['描述']
                                    }),
                                    createVNode(FormControl, null, {
                                      default: () => [
                                        createVNode(
                                          Textarea,
                                          mergeProps(
                                            {
                                              placeholder: '说明流水线用途或流程'
                                            },
                                            field
                                          ),
                                          null
                                        )
                                      ]
                                    }),
                                    createVNode(FormMessage, null, null)
                                  ]
                                })
                            },
                            null
                          ),
                          createVNode(
                            'div',
                            {
                              class: 'ingestion-row-3'
                            },
                            [
                              createVNode(
                                'div',
                                {
                                  class: 'ingestion-section'
                                },
                                [createTextVNode('节点配置')]
                              ),
                              createVNode(
                                'div',
                                {
                                  class: 'ingestion-row-2'
                                },
                                [
                                  createVNode(
                                    Button,
                                    {
                                      type: 'button',
                                      size: 'sm',
                                      variant: nodeMode.value === 'form' ? 'default' : 'outline',
                                      onClick: () => switchMode('form')
                                    },
                                    {
                                      default: () => ['表单配置']
                                    }
                                  ),
                                  createVNode(
                                    Button,
                                    {
                                      type: 'button',
                                      size: 'sm',
                                      variant: nodeMode.value === 'json' ? 'default' : 'outline',
                                      onClick: () => switchMode('json')
                                    },
                                    {
                                      default: () => ['JSON配置']
                                    }
                                  )
                                ]
                              )
                            ]
                          ),
                          nodeMode.value === 'json'
                            ? createVNode(
                                FormField,
                                {
                                  control: form.value.control,
                                  name: 'nodesJson',
                                  render: ({ field }: { field: any }) =>
                                    createVNode(FormItem, null, {
                                      default: () => [
                                        createVNode(FormLabel, null, {
                                          default: () => ['节点配置（JSON 数组）']
                                        }),
                                        createVNode(FormControl, null, {
                                          default: () => [
                                            createVNode(
                                              Textarea,
                                              mergeProps(
                                                {
                                                  placeholder:
                                                    '[{"nodeId":"fetch","nodeType":"fetcher","settings":{},"nextNodeId":"parse"}]',
                                                  rows: 10
                                                },
                                                field
                                              ),
                                              null
                                            )
                                          ]
                                        }),
                                        createVNode(FormMessage, null, null)
                                      ]
                                    })
                                },
                                null
                              )
                            : createVNode(
                                'div',
                                {
                                  class: 'ingestion-form'
                                },
                                [
                                  nodes.value.length === 0
                                    ? createVNode(
                                        'div',
                                        {
                                          class:
                                            'ingestion-section-2'
                                        },
                                        [createTextVNode('暂无节点，请添加节点配置')]
                                      )
                                    : null,
                                  nodes.value.map((node, index) =>
                                    createVNode(
                                      'div',
                                      {
                                        key: node.id,
                                        class: 'ingestion-stack'
                                      },
                                      [
                                        createVNode(
                                          'div',
                                          {
                                            class: 'ingestion-section-3'
                                          },
                                          [
                                            createVNode(
                                              'div',
                                              {
                                                class: 'ingestion-row-2'
                                              },
                                              [
                                                createVNode(
                                                  Badge,
                                                  {
                                                    variant: 'outline'
                                                  },
                                                  {
                                                    default: () => [node.nodeType]
                                                  }
                                                ),
                                                createVNode(
                                                  'span',
                                                  {
                                                    class: 'ingestion-label'
                                                  },
                                                  [createTextVNode('节点 '), index + 1]
                                                )
                                              ]
                                            ),
                                            createVNode(
                                              Button,
                                              {
                                                type: 'button',
                                                size: 'sm',
                                                variant: 'ghost',
                                                className: 'ingestion-button',
                                                onClick: () =>
                                                  setNodes((prev) =>
                                                    prev.filter((item) => item.id !== node.id)
                                                  )
                                              },
                                              {
                                                default: () => ['删除']
                                              }
                                            )
                                          ]
                                        ),
                                        createVNode(
                                          'div',
                                          {
                                            class: 'ingestion-grid'
                                          },
                                          [
                                            createVNode(
                                              'div',
                                              {
                                                class: 'ingestion-stack-2'
                                              },
                                              [
                                                createVNode(
                                                  'label',
                                                  {
                                                    class: 'ingestion-section'
                                                  },
                                                  [createTextVNode('节点ID')]
                                                ),
                                                createVNode(
                                                  Input,
                                                  {
                                                    value: node.nodeId,
                                                    onInput: (event: Event) =>
                                                      setNodes((prev) =>
                                                        prev.map((item) =>
                                                          item.id === node.id
                                                            ? {
                                                                ...item,
                                                                nodeId: (event.target as HTMLInputElement)
                                                                  .value
                                                              }
                                                            : item
                                                        )
                                                      ),
                                                    placeholder: '例如：fetch'
                                                  },
                                                  null
                                                )
                                              ]
                                            ),
                                            createVNode(
                                              'div',
                                              {
                                                class: 'ingestion-stack-2'
                                              },
                                              [
                                                createVNode(
                                                  'label',
                                                  {
                                                    class: 'ingestion-section'
                                                  },
                                                  [createTextVNode('节点类型')]
                                                ),
                                                createVNode(
                                                  Select,
                                                  {
                                                    modelValue: node.nodeType,
                                                    'onUpdate:modelValue': (
                                                      value:
                                                        | 'fetcher'
                                                        | 'parser'
                                                        | 'enhancer'
                                                        | 'chunker'
                                                        | 'enricher'
                                                        | 'indexer'
                                                    ) =>
                                                      setNodes((prev) =>
                                                        prev.map((item) =>
                                                          item.id === node.id
                                                            ? {
                                                                ...item,
                                                                nodeType: value as PipelineNodeType
                                                              }
                                                            : item
                                                        )
                                                      )
                                                  },
                                                  {
                                                    default: () => [
                                                      createVNode(SelectTrigger, null, {
                                                        default: () => [
                                                          createVNode(
                                                            SelectValue,
                                                            {
                                                              placeholder: '选择节点类型'
                                                            },
                                                            null
                                                          )
                                                        ]
                                                      }),
                                                      createVNode(SelectContent, null, {
                                                        default: () => [
                                                          NODE_TYPE_OPTIONS.map((option) =>
                                                            createVNode(
                                                              SelectItem,
                                                              {
                                                                key: option.value,
                                                                value: option.value
                                                              },
                                                              {
                                                                default: () => [option.label]
                                                              }
                                                            )
                                                          )
                                                        ]
                                                      })
                                                    ]
                                                  }
                                                )
                                              ]
                                            ),
                                            createVNode(
                                              'div',
                                              {
                                                class: 'ingestion-stack-2'
                                              },
                                              [
                                                createVNode(
                                                  'label',
                                                  {
                                                    class: 'ingestion-section'
                                                  },
                                                  [createTextVNode('下一节点ID')]
                                                ),
                                                createVNode(
                                                  Input,
                                                  {
                                                    value: node.nextNodeId,
                                                    onInput: (event: Event) =>
                                                      setNodes((prev) =>
                                                        prev.map((item) =>
                                                          item.id === node.id
                                                            ? {
                                                                ...item,
                                                                nextNodeId: (
                                                                  event.target as HTMLInputElement
                                                                ).value
                                                              }
                                                            : item
                                                        )
                                                      ),
                                                    placeholder: '例如：parse'
                                                  },
                                                  null
                                                )
                                              ]
                                            )
                                          ]
                                        ),
                                        node.nodeType === 'fetcher'
                                          ? createVNode(
                                              'div',
                                              {
                                                class:
                                                  'ingestion-section-4'
                                              },
                                              [createTextVNode('Fetcher 无额外配置')]
                                            )
                                          : null,
                                        node.nodeType === 'parser'
                                          ? createVNode(
                                              'div',
                                              {
                                                class: 'ingestion-stack-2'
                                              },
                                              [
                                                createVNode(
                                                  'label',
                                                  {
                                                    class: 'ingestion-section'
                                                  },
                                                  [createTextVNode('解析规则（JSON）')]
                                                ),
                                                createVNode(
                                                  Textarea,
                                                  {
                                                    rows: 5,
                                                    value: node.parser.rulesJson,
                                                    onInput: (event: Event) =>
                                                      setNodes((prev) =>
                                                        prev.map((item) =>
                                                          item.id === node.id
                                                            ? {
                                                                ...item,
                                                                parser: {
                                                                  ...item.parser,
                                                                  rulesJson: (
                                                                    event.target as HTMLInputElement
                                                                  ).value
                                                                }
                                                              }
                                                            : item
                                                        )
                                                      ),
                                                    placeholder: '[{"mimeType":"PDF","options":{}}]'
                                                  },
                                                  null
                                                )
                                              ]
                                            )
                                          : null,
                                        node.nodeType === 'chunker'
                                          ? createVNode(
                                              'div',
                                              {
                                                class: 'ingestion-grid'
                                              },
                                              [
                                                createVNode(
                                                  'div',
                                                  {
                                                    class: 'ingestion-stack-2'
                                                  },
                                                  [
                                                    createVNode(
                                                      'label',
                                                      {
                                                        class: 'ingestion-section'
                                                      },
                                                      [createTextVNode('分块策略')]
                                                    ),
                                                    createVNode(
                                                      Select,
                                                      {
                                                        modelValue: node.chunker.strategy,
                                                        'onUpdate:modelValue': (value: string) =>
                                                          setNodes((prev) =>
                                                            prev.map((item) =>
                                                              item.id === node.id
                                                                ? {
                                                                    ...item,
                                                                    chunker: {
                                                                      ...item.chunker,
                                                                      strategy: value
                                                                    }
                                                                  }
                                                                : item
                                                            )
                                                          )
                                                      },
                                                      {
                                                        default: () => [
                                                          createVNode(SelectTrigger, null, {
                                                            default: () => [
                                                              createVNode(
                                                                SelectValue,
                                                                {
                                                                  placeholder: '选择策略'
                                                                },
                                                                null
                                                              )
                                                            ]
                                                          }),
                                                          createVNode(SelectContent, null, {
                                                            default: () => [
                                                              CHUNK_STRATEGY_OPTIONS.map((option) =>
                                                                createVNode(
                                                                  SelectItem,
                                                                  {
                                                                    key: option.value,
                                                                    value: option.value
                                                                  },
                                                                  {
                                                                    default: () => [option.label]
                                                                  }
                                                                )
                                                              )
                                                            ]
                                                          })
                                                        ]
                                                      }
                                                    )
                                                  ]
                                                ),
                                                createVNode(
                                                  'div',
                                                  {
                                                    class: 'ingestion-stack-2'
                                                  },
                                                  [
                                                    createVNode(
                                                      'label',
                                                      {
                                                        class: 'ingestion-section'
                                                      },
                                                      [createTextVNode('Chunk Size')]
                                                    ),
                                                    createVNode(
                                                      Input,
                                                      {
                                                        type: 'number',
                                                        value: node.chunker.chunkSize,
                                                        onInput: (event: Event) =>
                                                          setNodes((prev) =>
                                                            prev.map((item) =>
                                                              item.id === node.id
                                                                ? {
                                                                    ...item,
                                                                    chunker: {
                                                                      ...item.chunker,
                                                                      chunkSize: (
                                                                        event.target as HTMLInputElement
                                                                      ).value
                                                                    }
                                                                  }
                                                                : item
                                                            )
                                                          ),
                                                        placeholder: '例如：512'
                                                      },
                                                      null
                                                    )
                                                  ]
                                                ),
                                                createVNode(
                                                  'div',
                                                  {
                                                    class: 'ingestion-stack-2'
                                                  },
                                                  [
                                                    createVNode(
                                                      'label',
                                                      {
                                                        class: 'ingestion-section'
                                                      },
                                                      [createTextVNode('Overlap Size')]
                                                    ),
                                                    createVNode(
                                                      Input,
                                                      {
                                                        type: 'number',
                                                        value: node.chunker.overlapSize,
                                                        onInput: (event: Event) =>
                                                          setNodes((prev) =>
                                                            prev.map((item) =>
                                                              item.id === node.id
                                                                ? {
                                                                    ...item,
                                                                    chunker: {
                                                                      ...item.chunker,
                                                                      overlapSize: (
                                                                        event.target as HTMLInputElement
                                                                      ).value
                                                                    }
                                                                  }
                                                                : item
                                                            )
                                                          ),
                                                        placeholder: '例如：128'
                                                      },
                                                      null
                                                    )
                                                  ]
                                                ),
                                                createVNode(
                                                  'div',
                                                  {
                                                    class: 'ingestion-stack-2'
                                                  },
                                                  [
                                                    createVNode(
                                                      'label',
                                                      {
                                                        class: 'ingestion-section'
                                                      },
                                                      [createTextVNode('自定义分隔符')]
                                                    ),
                                                    createVNode(
                                                      Input,
                                                      {
                                                        value: node.chunker.separator,
                                                        onInput: (event: Event) =>
                                                          setNodes((prev) =>
                                                            prev.map((item) =>
                                                              item.id === node.id
                                                                ? {
                                                                    ...item,
                                                                    chunker: {
                                                                      ...item.chunker,
                                                                      separator: (
                                                                        event.target as HTMLInputElement
                                                                      ).value
                                                                    }
                                                                  }
                                                                : item
                                                            )
                                                          ),
                                                        placeholder: '可选'
                                                      },
                                                      null
                                                    )
                                                  ]
                                                )
                                              ]
                                            )
                                          : null,
                                        node.nodeType === 'enhancer'
                                          ? createVNode(
                                              'div',
                                              {
                                                class: 'ingestion-form'
                                              },
                                              [
                                                createVNode(
                                                  'div',
                                                  {
                                                    class: 'ingestion-stack-2'
                                                  },
                                                  [
                                                    createVNode(
                                                      'label',
                                                      {
                                                        class: 'ingestion-section'
                                                      },
                                                      [createTextVNode('模型ID')]
                                                    ),
                                                    createVNode(
                                                      Input,
                                                      {
                                                        value: node.enhancer.modelId,
                                                        onInput: (event: Event) =>
                                                          setNodes((prev) =>
                                                            prev.map((item) =>
                                                              item.id === node.id
                                                                ? {
                                                                    ...item,
                                                                    enhancer: {
                                                                      ...item.enhancer,
                                                                      modelId: (
                                                                        event.target as HTMLInputElement
                                                                      ).value
                                                                    }
                                                                  }
                                                                : item
                                                            )
                                                          ),
                                                        placeholder: '可选'
                                                      },
                                                      null
                                                    )
                                                  ]
                                                ),
                                                createVNode(
                                                  'div',
                                                  {
                                                    class: 'ingestion-section-3'
                                                  },
                                                  [
                                                    createVNode(
                                                      'span',
                                                      {
                                                        class: 'ingestion-section'
                                                      },
                                                      [createTextVNode('增强任务')]
                                                    ),
                                                    createVNode(
                                                      Button,
                                                      {
                                                        type: 'button',
                                                        size: 'sm',
                                                        variant: 'outline',
                                                        onClick: () =>
                                                          setNodes((prev) =>
                                                            prev.map((item) =>
                                                              item.id === node.id
                                                                ? {
                                                                    ...item,
                                                                    enhancer: {
                                                                      ...item.enhancer,
                                                                      tasks: [
                                                                        ...item.enhancer.tasks,
                                                                        createTask('context_enhance')
                                                                      ]
                                                                    }
                                                                  }
                                                                : item
                                                            )
                                                          )
                                                      },
                                                      {
                                                        default: () => [
                                                          createVNode(
                                                            Plus,
                                                            {
                                                              class: 'ingestion-plus'
                                                            },
                                                            null
                                                          ),
                                                          '添加任务'
                                                        ]
                                                      }
                                                    )
                                                  ]
                                                ),
                                                node.enhancer.tasks.length === 0
                                                  ? createVNode(
                                                      'div',
                                                      {
                                                        class:
                                                          'ingestion-section-5'
                                                      },
                                                      [createTextVNode('暂无任务')]
                                                    )
                                                  : createVNode(
                                                      'div',
                                                      {
                                                        class: 'ingestion-stack-3'
                                                      },
                                                      [
                                                        node.enhancer.tasks.map((task, taskIndex) =>
                                                          createVNode(
                                                            'div',
                                                            {
                                                              key: task.id,
                                                              class: 'ingestion-stack-4'
                                                            },
                                                            [
                                                              createVNode(
                                                                'div',
                                                                {
                                                                  class: 'ingestion-section-3'
                                                                },
                                                                [
                                                                  createVNode(
                                                                    'span',
                                                                    {
                                                                      class: 'ingestion-label-2'
                                                                    },
                                                                    [
                                                                      createTextVNode('任务 '),
                                                                      taskIndex + 1
                                                                    ]
                                                                  ),
                                                                  createVNode(
                                                                    Button,
                                                                    {
                                                                      type: 'button',
                                                                      size: 'sm',
                                                                      variant: 'ghost',
                                                                      className:
                                                                        'ingestion-button',
                                                                      onClick: () =>
                                                                        setNodes((prev) =>
                                                                          prev.map((item) =>
                                                                            item.id === node.id
                                                                              ? {
                                                                                  ...item,
                                                                                  enhancer: {
                                                                                    ...item.enhancer,
                                                                                    tasks:
                                                                                      item.enhancer.tasks.filter(
                                                                                        (t) =>
                                                                                          t.id !== task.id
                                                                                      )
                                                                                  }
                                                                                }
                                                                              : item
                                                                          )
                                                                        )
                                                                    },
                                                                    {
                                                                      default: () => ['删除']
                                                                    }
                                                                  )
                                                                ]
                                                              ),
                                                              createVNode(
                                                                'div',
                                                                {
                                                                  class: 'ingestion-stack-2'
                                                                },
                                                                [
                                                                  createVNode(
                                                                    'label',
                                                                    {
                                                                      class: 'ingestion-section'
                                                                    },
                                                                    [createTextVNode('任务类型')]
                                                                  ),
                                                                  createVNode(
                                                                    Select,
                                                                    {
                                                                      modelValue: task.type,
                                                                      'onUpdate:modelValue': (
                                                                        value: string
                                                                      ) =>
                                                                        setNodes((prev) =>
                                                                          prev.map((item) =>
                                                                            item.id === node.id
                                                                              ? {
                                                                                  ...item,
                                                                                  enhancer: {
                                                                                    ...item.enhancer,
                                                                                    tasks:
                                                                                      item.enhancer.tasks.map(
                                                                                        (t) =>
                                                                                          t.id === task.id
                                                                                            ? {
                                                                                                ...t,
                                                                                                type: value
                                                                                              }
                                                                                            : t
                                                                                      )
                                                                                  }
                                                                                }
                                                                              : item
                                                                          )
                                                                        )
                                                                    },
                                                                    {
                                                                      default: () => [
                                                                        createVNode(SelectTrigger, null, {
                                                                          default: () => [
                                                                            createVNode(
                                                                              SelectValue,
                                                                              {
                                                                                placeholder: '选择类型'
                                                                              },
                                                                              null
                                                                            )
                                                                          ]
                                                                        }),
                                                                        createVNode(SelectContent, null, {
                                                                          default: () => [
                                                                            ENHANCER_TASK_OPTIONS.map(
                                                                              (option) =>
                                                                                createVNode(
                                                                                  SelectItem,
                                                                                  {
                                                                                    key: option.value,
                                                                                    value: option.value
                                                                                  },
                                                                                  {
                                                                                    default: () => [
                                                                                      option.label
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
                                                              ),
                                                              createVNode(
                                                                'div',
                                                                {
                                                                  class: 'ingestion-stack-2'
                                                                },
                                                                [
                                                                  createVNode(
                                                                    'label',
                                                                    {
                                                                      class: 'ingestion-section'
                                                                    },
                                                                    [createTextVNode('System Prompt')]
                                                                  ),
                                                                  createVNode(
                                                                    Textarea,
                                                                    {
                                                                      rows: 2,
                                                                      value: task.systemPrompt,
                                                                      onInput: (event: Event) =>
                                                                        setNodes((prev) =>
                                                                          prev.map((item) =>
                                                                            item.id === node.id
                                                                              ? {
                                                                                  ...item,
                                                                                  enhancer: {
                                                                                    ...item.enhancer,
                                                                                    tasks:
                                                                                      item.enhancer.tasks.map(
                                                                                        (t) =>
                                                                                          t.id === task.id
                                                                                            ? {
                                                                                                ...t,
                                                                                                systemPrompt:
                                                                                                  (
                                                                                                    event.target as HTMLInputElement
                                                                                                  ).value
                                                                                              }
                                                                                            : t
                                                                                      )
                                                                                  }
                                                                                }
                                                                              : item
                                                                          )
                                                                        ),
                                                                      placeholder: '可选'
                                                                    },
                                                                    null
                                                                  )
                                                                ]
                                                              ),
                                                              createVNode(
                                                                'div',
                                                                {
                                                                  class: 'ingestion-stack-2'
                                                                },
                                                                [
                                                                  createVNode(
                                                                    'label',
                                                                    {
                                                                      class: 'ingestion-section'
                                                                    },
                                                                    [createTextVNode('User Prompt 模板')]
                                                                  ),
                                                                  createVNode(
                                                                    Textarea,
                                                                    {
                                                                      rows: 2,
                                                                      value: task.userPromptTemplate,
                                                                      onInput: (event: Event) =>
                                                                        setNodes((prev) =>
                                                                          prev.map((item) =>
                                                                            item.id === node.id
                                                                              ? {
                                                                                  ...item,
                                                                                  enhancer: {
                                                                                    ...item.enhancer,
                                                                                    tasks:
                                                                                      item.enhancer.tasks.map(
                                                                                        (t) =>
                                                                                          t.id === task.id
                                                                                            ? {
                                                                                                ...t,
                                                                                                userPromptTemplate:
                                                                                                  (
                                                                                                    event.target as HTMLInputElement
                                                                                                  ).value
                                                                                              }
                                                                                            : t
                                                                                      )
                                                                                  }
                                                                                }
                                                                              : item
                                                                          )
                                                                        ),
                                                                      placeholder: '可选'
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
                                              ]
                                            )
                                          : null,
                                        node.nodeType === 'enricher'
                                          ? createVNode(
                                              'div',
                                              {
                                                class: 'ingestion-form'
                                              },
                                              [
                                                createVNode(
                                                  'div',
                                                  {
                                                    class: 'ingestion-grid'
                                                  },
                                                  [
                                                    createVNode(
                                                      'div',
                                                      {
                                                        class: 'ingestion-stack-2'
                                                      },
                                                      [
                                                        createVNode(
                                                          'label',
                                                          {
                                                            class: 'ingestion-section'
                                                          },
                                                          [createTextVNode('模型ID')]
                                                        ),
                                                        createVNode(
                                                          Input,
                                                          {
                                                            value: node.enricher.modelId,
                                                            onInput: (event: Event) =>
                                                              setNodes((prev) =>
                                                                prev.map((item) =>
                                                                  item.id === node.id
                                                                    ? {
                                                                        ...item,
                                                                        enricher: {
                                                                          ...item.enricher,
                                                                          modelId: (
                                                                            event.target as HTMLInputElement
                                                                          ).value
                                                                        }
                                                                      }
                                                                    : item
                                                                )
                                                              ),
                                                            placeholder: '可选'
                                                          },
                                                          null
                                                        )
                                                      ]
                                                    ),
                                                    createVNode(
                                                      'div',
                                                      {
                                                        class: 'ingestion-stack-2'
                                                      },
                                                      [
                                                        createVNode(
                                                          'label',
                                                          {
                                                            class: 'ingestion-section'
                                                          },
                                                          [createTextVNode('附加文档元数据')]
                                                        ),
                                                        createVNode(
                                                          Select,
                                                          {
                                                            modelValue: node.enricher.attachDocumentMetadata
                                                              ? 'true'
                                                              : 'false',
                                                            'onUpdate:modelValue': (
                                                              value: 'true' | 'false'
                                                            ) =>
                                                              setNodes((prev) =>
                                                                prev.map((item) =>
                                                                  item.id === node.id
                                                                    ? {
                                                                        ...item,
                                                                        enricher: {
                                                                          ...item.enricher,
                                                                          attachDocumentMetadata:
                                                                            value === 'true'
                                                                        }
                                                                      }
                                                                    : item
                                                                )
                                                              )
                                                          },
                                                          {
                                                            default: () => [
                                                              createVNode(SelectTrigger, null, {
                                                                default: () => [
                                                                  createVNode(
                                                                    SelectValue,
                                                                    {
                                                                      placeholder: '选择'
                                                                    },
                                                                    null
                                                                  )
                                                                ]
                                                              }),
                                                              createVNode(SelectContent, null, {
                                                                default: () => [
                                                                  createVNode(
                                                                    SelectItem,
                                                                    {
                                                                      value: 'true'
                                                                    },
                                                                    {
                                                                      default: () => ['是']
                                                                    }
                                                                  ),
                                                                  createVNode(
                                                                    SelectItem,
                                                                    {
                                                                      value: 'false'
                                                                    },
                                                                    {
                                                                      default: () => ['否']
                                                                    }
                                                                  )
                                                                ]
                                                              })
                                                            ]
                                                          }
                                                        )
                                                      ]
                                                    )
                                                  ]
                                                ),
                                                createVNode(
                                                  'div',
                                                  {
                                                    class: 'ingestion-section-3'
                                                  },
                                                  [
                                                    createVNode(
                                                      'span',
                                                      {
                                                        class: 'ingestion-section'
                                                      },
                                                      [createTextVNode('富集任务')]
                                                    ),
                                                    createVNode(
                                                      Button,
                                                      {
                                                        type: 'button',
                                                        size: 'sm',
                                                        variant: 'outline',
                                                        onClick: () =>
                                                          setNodes((prev) =>
                                                            prev.map((item) =>
                                                              item.id === node.id
                                                                ? {
                                                                    ...item,
                                                                    enricher: {
                                                                      ...item.enricher,
                                                                      tasks: [
                                                                        ...item.enricher.tasks,
                                                                        createTask('keywords')
                                                                      ]
                                                                    }
                                                                  }
                                                                : item
                                                            )
                                                          )
                                                      },
                                                      {
                                                        default: () => [
                                                          createVNode(
                                                            Plus,
                                                            {
                                                              class: 'ingestion-plus'
                                                            },
                                                            null
                                                          ),
                                                          '添加任务'
                                                        ]
                                                      }
                                                    )
                                                  ]
                                                ),
                                                node.enricher.tasks.length === 0
                                                  ? createVNode(
                                                      'div',
                                                      {
                                                        class:
                                                          'ingestion-section-5'
                                                      },
                                                      [createTextVNode('暂无任务')]
                                                    )
                                                  : createVNode(
                                                      'div',
                                                      {
                                                        class: 'ingestion-stack-3'
                                                      },
                                                      [
                                                        node.enricher.tasks.map((task, taskIndex) =>
                                                          createVNode(
                                                            'div',
                                                            {
                                                              key: task.id,
                                                              class: 'ingestion-stack-4'
                                                            },
                                                            [
                                                              createVNode(
                                                                'div',
                                                                {
                                                                  class: 'ingestion-section-3'
                                                                },
                                                                [
                                                                  createVNode(
                                                                    'span',
                                                                    {
                                                                      class: 'ingestion-label-2'
                                                                    },
                                                                    [
                                                                      createTextVNode('任务 '),
                                                                      taskIndex + 1
                                                                    ]
                                                                  ),
                                                                  createVNode(
                                                                    Button,
                                                                    {
                                                                      type: 'button',
                                                                      size: 'sm',
                                                                      variant: 'ghost',
                                                                      className:
                                                                        'ingestion-button',
                                                                      onClick: () =>
                                                                        setNodes((prev) =>
                                                                          prev.map((item) =>
                                                                            item.id === node.id
                                                                              ? {
                                                                                  ...item,
                                                                                  enricher: {
                                                                                    ...item.enricher,
                                                                                    tasks:
                                                                                      item.enricher.tasks.filter(
                                                                                        (t) =>
                                                                                          t.id !== task.id
                                                                                      )
                                                                                  }
                                                                                }
                                                                              : item
                                                                          )
                                                                        )
                                                                    },
                                                                    {
                                                                      default: () => ['删除']
                                                                    }
                                                                  )
                                                                ]
                                                              ),
                                                              createVNode(
                                                                'div',
                                                                {
                                                                  class: 'ingestion-stack-2'
                                                                },
                                                                [
                                                                  createVNode(
                                                                    'label',
                                                                    {
                                                                      class: 'ingestion-section'
                                                                    },
                                                                    [createTextVNode('任务类型')]
                                                                  ),
                                                                  createVNode(
                                                                    Select,
                                                                    {
                                                                      modelValue: task.type,
                                                                      'onUpdate:modelValue': (
                                                                        value: string
                                                                      ) =>
                                                                        setNodes((prev) =>
                                                                          prev.map((item) =>
                                                                            item.id === node.id
                                                                              ? {
                                                                                  ...item,
                                                                                  enricher: {
                                                                                    ...item.enricher,
                                                                                    tasks:
                                                                                      item.enricher.tasks.map(
                                                                                        (t) =>
                                                                                          t.id === task.id
                                                                                            ? {
                                                                                                ...t,
                                                                                                type: value
                                                                                              }
                                                                                            : t
                                                                                      )
                                                                                  }
                                                                                }
                                                                              : item
                                                                          )
                                                                        )
                                                                    },
                                                                    {
                                                                      default: () => [
                                                                        createVNode(SelectTrigger, null, {
                                                                          default: () => [
                                                                            createVNode(
                                                                              SelectValue,
                                                                              {
                                                                                placeholder: '选择类型'
                                                                              },
                                                                              null
                                                                            )
                                                                          ]
                                                                        }),
                                                                        createVNode(SelectContent, null, {
                                                                          default: () => [
                                                                            ENRICHER_TASK_OPTIONS.map(
                                                                              (option) =>
                                                                                createVNode(
                                                                                  SelectItem,
                                                                                  {
                                                                                    key: option.value,
                                                                                    value: option.value
                                                                                  },
                                                                                  {
                                                                                    default: () => [
                                                                                      option.label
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
                                                              ),
                                                              createVNode(
                                                                'div',
                                                                {
                                                                  class: 'ingestion-stack-2'
                                                                },
                                                                [
                                                                  createVNode(
                                                                    'label',
                                                                    {
                                                                      class: 'ingestion-section'
                                                                    },
                                                                    [createTextVNode('System Prompt')]
                                                                  ),
                                                                  createVNode(
                                                                    Textarea,
                                                                    {
                                                                      rows: 2,
                                                                      value: task.systemPrompt,
                                                                      onInput: (event: Event) =>
                                                                        setNodes((prev) =>
                                                                          prev.map((item) =>
                                                                            item.id === node.id
                                                                              ? {
                                                                                  ...item,
                                                                                  enricher: {
                                                                                    ...item.enricher,
                                                                                    tasks:
                                                                                      item.enricher.tasks.map(
                                                                                        (t) =>
                                                                                          t.id === task.id
                                                                                            ? {
                                                                                                ...t,
                                                                                                systemPrompt:
                                                                                                  (
                                                                                                    event.target as HTMLInputElement
                                                                                                  ).value
                                                                                              }
                                                                                            : t
                                                                                      )
                                                                                  }
                                                                                }
                                                                              : item
                                                                          )
                                                                        ),
                                                                      placeholder: '可选'
                                                                    },
                                                                    null
                                                                  )
                                                                ]
                                                              ),
                                                              createVNode(
                                                                'div',
                                                                {
                                                                  class: 'ingestion-stack-2'
                                                                },
                                                                [
                                                                  createVNode(
                                                                    'label',
                                                                    {
                                                                      class: 'ingestion-section'
                                                                    },
                                                                    [createTextVNode('User Prompt 模板')]
                                                                  ),
                                                                  createVNode(
                                                                    Textarea,
                                                                    {
                                                                      rows: 2,
                                                                      value: task.userPromptTemplate,
                                                                      onInput: (event: Event) =>
                                                                        setNodes((prev) =>
                                                                          prev.map((item) =>
                                                                            item.id === node.id
                                                                              ? {
                                                                                  ...item,
                                                                                  enricher: {
                                                                                    ...item.enricher,
                                                                                    tasks:
                                                                                      item.enricher.tasks.map(
                                                                                        (t) =>
                                                                                          t.id === task.id
                                                                                            ? {
                                                                                                ...t,
                                                                                                userPromptTemplate:
                                                                                                  (
                                                                                                    event.target as HTMLInputElement
                                                                                                  ).value
                                                                                              }
                                                                                            : t
                                                                                      )
                                                                                  }
                                                                                }
                                                                              : item
                                                                          )
                                                                        ),
                                                                      placeholder: '可选'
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
                                              ]
                                            )
                                          : null,
                                        node.nodeType === 'indexer'
                                          ? createVNode(
                                              'div',
                                              {
                                                class: 'ingestion-grid'
                                              },
                                              [
                                                createVNode(
                                                  'div',
                                                  {
                                                    class: 'ingestion-stack-2'
                                                  },
                                                  [
                                                    createVNode(
                                                      'label',
                                                      {
                                                        class: 'ingestion-section'
                                                      },
                                                      [createTextVNode('Embedding 模型')]
                                                    ),
                                                    createVNode(
                                                      Input,
                                                      {
                                                        value: node.indexer.embeddingModel,
                                                        onInput: (event: Event) =>
                                                          setNodes((prev) =>
                                                            prev.map((item) =>
                                                              item.id === node.id
                                                                ? {
                                                                    ...item,
                                                                    indexer: {
                                                                      ...item.indexer,
                                                                      embeddingModel: (
                                                                        event.target as HTMLInputElement
                                                                      ).value
                                                                    }
                                                                  }
                                                                : item
                                                            )
                                                          ),
                                                        placeholder: '可选'
                                                      },
                                                      null
                                                    )
                                                  ]
                                                ),
                                                createVNode(
                                                  'div',
                                                  {
                                                    class: 'ingestion-stack-2'
                                                  },
                                                  [
                                                    createVNode(
                                                      'label',
                                                      {
                                                        class: 'ingestion-section'
                                                      },
                                                      [createTextVNode('元数据字段')]
                                                    ),
                                                    createVNode(
                                                      Input,
                                                      {
                                                        value: node.indexer.metadataFields,
                                                        onInput: (event: Event) =>
                                                          setNodes((prev) =>
                                                            prev.map((item) =>
                                                              item.id === node.id
                                                                ? {
                                                                    ...item,
                                                                    indexer: {
                                                                      ...item.indexer,
                                                                      metadataFields: (
                                                                        event.target as HTMLInputElement
                                                                      ).value
                                                                    }
                                                                  }
                                                                : item
                                                            )
                                                          ),
                                                        placeholder: '用逗号分隔，如 keywords,summary'
                                                      },
                                                      null
                                                    )
                                                  ]
                                                )
                                              ]
                                            )
                                          : null,
                                        createVNode(
                                          'div',
                                          {
                                            class: 'ingestion-stack-2'
                                          },
                                          [
                                            createVNode(
                                              'label',
                                              {
                                                class: 'ingestion-section'
                                              },
                                              [createTextVNode('条件（JSON / SpEL，可选）')]
                                            ),
                                            createVNode(
                                              Textarea,
                                              {
                                                rows: 2,
                                                value: node.condition,
                                                onInput: (event: Event) =>
                                                  setNodes((prev) =>
                                                    prev.map((item) =>
                                                      item.id === node.id
                                                        ? {
                                                            ...item,
                                                            condition: (event.target as HTMLInputElement)
                                                              .value
                                                          }
                                                        : item
                                                    )
                                                  ),
                                                placeholder:
                                                  '{"field":"source_type","op":"eq","value":"file"} 或 #context.source.type == "file"'
                                              },
                                              null
                                            )
                                          ]
                                        )
                                      ]
                                    )
                                  ),
                                  createVNode(
                                    Button,
                                    {
                                      type: 'button',
                                      variant: 'outline',
                                      onClick: () => setNodes((prev) => [...prev, createNode()])
                                    },
                                    {
                                      default: () => [
                                        createVNode(
                                          Plus,
                                          {
                                            class: 'ingestion-plus'
                                          },
                                          null
                                        ),
                                        '添加节点'
                                      ]
                                    }
                                  )
                                ]
                              ),
                          createVNode(DialogFooter, null, {
                            default: () => [
                              createVNode(
                                Button,
                                {
                                  type: 'button',
                                  variant: 'outline',
                                  onClick: () => componentProps.onOpenChange(false),
                                  disabled: saving.value
                                },
                                {
                                  default: () => ['取消']
                                }
                              ),
                              createVNode(
                                Button,
                                {
                                  type: 'submit',
                                  disabled: saving.value
                                },
                                {
                                  default: () => [saving.value ? '保存中...' : '保存']
                                }
                              )
                            ]
                          })
                        ]
                      )
                    ]
                  })
                ]
              }
            )
          ]
        }
      )
    }
  },
  {
    name: 'PipelineDialog',
    inheritAttrs: false,
    props: ['open', 'mode', 'pipeline', 'onOpenChange', 'onSubmit']
  }
)
interface PipelineNodesDialogProps {
  open: boolean
  pipeline: IngestionPipeline | null
  onOpenChange: (open: boolean) => void
}
const PipelineNodesDialog = defineComponent(
  (componentProps: PipelineNodesDialogProps) => {
    const nodes = computed(() => componentProps.pipeline?.nodes || [])
    return () => {
      return createVNode(
        Dialog,
        {
          open: componentProps.open,
          'onUpdate:open': componentProps.onOpenChange
        },
        {
          default: () => [
            createVNode(
              DialogContent,
              {
                className: 'sidebar-scroll ingestion-dialog-content-2',
                onOpenAutoFocus: (event: Event) => event.preventDefault()
              },
              {
                default: () => [
                  createVNode(DialogHeader, null, {
                    default: () => [
                      createVNode(DialogTitle, null, {
                        default: () => ['流水线节点']
                      }),
                      createVNode(DialogDescription, null, {
                        default: () => [componentProps.pipeline?.name || '']
                      })
                    ]
                  }),
                  nodes.value.length === 0
                    ? createVNode(
                        'div',
                        {
                          class: 'ingestion-section-6'
                        },
                        [createTextVNode('暂无节点')]
                      )
                    : createVNode(
                        Table,
                        {
                          className: 'ingestion-table'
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
                                        className: 'ingestion-table-head'
                                      },
                                      {
                                        default: () => ['#']
                                      }
                                    ),
                                    createVNode(
                                      TableHead,
                                      {
                                        className: 'ingestion-table-head-2'
                                      },
                                      {
                                        default: () => ['节点ID']
                                      }
                                    ),
                                    createVNode(
                                      TableHead,
                                      {
                                        className: 'ingestion-table-head-3'
                                      },
                                      {
                                        default: () => ['类型']
                                      }
                                    ),
                                    createVNode(
                                      TableHead,
                                      {
                                        className: 'ingestion-table-head-4'
                                      },
                                      {
                                        default: () => ['下一节点']
                                      }
                                    ),
                                    createVNode(TableHead, null, {
                                      default: () => ['配置']
                                    })
                                  ]
                                })
                              ]
                            }),
                            createVNode(TableBody, null, {
                              default: () => [
                                nodes.value.map((node, index) =>
                                  createVNode(
                                    TableRow,
                                    {
                                      key: node.id || `${node.nodeId}-${index}`
                                    },
                                    {
                                      default: () => [
                                        createVNode(TableCell, null, {
                                          default: () => [index + 1]
                                        }),
                                        createVNode(
                                          TableCell,
                                          {
                                            className: 'ingestion-table-cell'
                                          },
                                          {
                                            default: () => [node.nodeId]
                                          }
                                        ),
                                        createVNode(TableCell, null, {
                                          default: () => [
                                            createVNode(
                                              Badge,
                                              {
                                                variant: 'outline'
                                              },
                                              {
                                                default: () => [node.nodeType]
                                              }
                                            )
                                          ]
                                        }),
                                        createVNode(TableCell, null, {
                                          default: () => [node.nextNodeId || '-']
                                        }),
                                        createVNode(TableCell, null, {
                                          default: () => [
                                            createVNode(
                                              'pre',
                                              {
                                                class:
                                                  'ingestion-pre'
                                              },
                                              [truncateJson(node.settings || node.condition)]
                                            )
                                          ]
                                        })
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
              }
            )
          ]
        }
      )
    }
  },
  {
    name: 'PipelineNodesDialog',
    inheritAttrs: false,
    props: ['open', 'pipeline', 'onOpenChange']
  }
)
interface TaskDialogProps {
  open: boolean
  pipelineOptions: IngestionPipeline[]
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: IngestionTaskCreatePayload) => Promise<void>
  onUpload: (pipelineId: string, file: File) => Promise<void>
}
const TaskDialog = defineComponent(
  (componentProps: TaskDialogProps) => {
    const saving = shallowRef(false),
      setSaving = refSetter(saving)
    const localFile = shallowRef<File | null>(null),
      setLocalFile = refSetter(localFile)
    const maxFileSize = shallowRef<number>(50 * 1024 * 1024),
      setMaxFileSize = refSetter(maxFileSize)
    const form = computed(() =>
      useForm<TaskFormValues>({
        resolver: zodResolver(taskSchema),
        defaultValues: {
          pipelineId: componentProps.pipelineOptions[0]?.id || '',
          sourceType: 'file',
          location: '',
          fileName: '',
          credentialsJson: '',
          metadataJson: ''
        }
      })
    )
    const sourceType = computed(() => form.value.watch('sourceType'))
    const isLocalFile = computed(() => sourceType.value === 'file')
    const sourceMeta = (() => {
      switch (sourceType.value) {
        case 'file':
          return {
            locationPlaceholder: '/path/to/file 或 file://path/to/file',
            locationHint: '支持本地文件路径或 file:// 协议',
            credentialsHint: ''
          }
        case 'feishu':
          return {
            locationPlaceholder: 'https://open.feishu.cn/...',
            locationHint: '填写飞书文档链接',
            credentialsHint: '{"tenantAccessToken":"..."} 或 {"app_id":"...","app_secret":"..."}'
          }
        case 'url':
        default:
          return {
            locationPlaceholder: 'https://example.com/file.pdf',
            locationHint: '支持 http/https 链接',
            credentialsHint: '{"token":"xxx"} 或 {"Authorization":"Bearer xxx"}'
          }
      }
    })()
    const showCredentials = computed(() => sourceType.value === 'url' || sourceType.value === 'feishu')
    const parseJsonField = (value?: string) => {
      if (!value || !value.trim()) return undefined
      try {
        return JSON.parse(value)
      } catch {
        return null
      }
    }
    const handleSubmit = async (values: TaskFormValues) => {
      if (values.sourceType === 'file') {
        if (!localFile.value) {
          toast.error('请选择文件')
          return
        }
        if (localFile.value.size > maxFileSize.value) {
          const sizeMB = Math.floor(maxFileSize.value / 1024 / 1024)
          toast.error(`上传文件大小超过限制，最大允许 ${sizeMB}MB`)
          return
        }
        setSaving(true)
        try {
          await componentProps.onUpload(values.pipelineId, localFile.value)
        } catch (error) {
          toast.error(getErrorMessage(error, '上传失败'))
          console.error(error)
        } finally {
          setSaving(false)
        }
        return
      }
      const credentials = parseJsonField(values.credentialsJson)
      if (credentials === null) {
        form.value.setError('credentialsJson', {
          message: '凭证JSON格式错误'
        })
        return
      }
      const metadata = parseJsonField(values.metadataJson)
      if (metadata === null) {
        form.value.setError('metadataJson', {
          message: '元数据JSON格式错误'
        })
        return
      }
      setSaving(true)
      try {
        const location = values.location?.trim() || ''
        if (!location) {
          form.value.setError('location', {
            message: '请输入来源地址'
          })
          return
        }
        const normalizedType = values.sourceType ? values.sourceType.toUpperCase() : values.sourceType
        const payload: IngestionTaskCreatePayload = {
          pipelineId: values.pipelineId,
          source: {
            type: normalizedType,
            location,
            fileName: values.fileName?.trim() || undefined,
            credentials: credentials as Record<string, string> | undefined
          },
          metadata: metadata as Record<string, unknown> | undefined
        }
        await componentProps.onSubmit(payload)
      } catch (error) {
        toast.error(getErrorMessage(error, '创建失败'))
        console.error(error)
      } finally {
        setSaving(false)
      }
    }
    watchEffectWithCleanup(
      () => {
        if (componentProps.open) {
          form.value.reset({
            pipelineId: componentProps.pipelineOptions[0]?.id || '',
            sourceType: 'file',
            location: '',
            fileName: '',
            credentialsJson: '',
            metadataJson: ''
          })
          setLocalFile(null)
          getSystemSettings()
            .then((settings) => setMaxFileSize(settings.upload.maxFileSize))
            .catch(() => {})
        }
      },
      () => [componentProps.open, componentProps.pipelineOptions, form.value]
    )
    watchEffectWithCleanup(
      () => {
        if (!isLocalFile.value) {
          setLocalFile(null)
        }
      },
      () => [isLocalFile.value]
    )
    return () => {
      return createVNode(
        Dialog,
        {
          open: componentProps.open,
          'onUpdate:open': componentProps.onOpenChange
        },
        {
          default: () => [
            createVNode(
              DialogContent,
              {
                className: 'sidebar-scroll ingestion-dialog-content-2'
              },
              {
                default: () => [
                  createVNode(DialogHeader, null, {
                    default: () => [
                      createVNode(DialogTitle, null, {
                        default: () => ['新建通道任务']
                      }),
                      createVNode(DialogDescription, null, {
                        default: () => ['支持 Local File / URL / Feishu 来源，Local File 会直接上传文件']
                      })
                    ]
                  }),
                  createVNode(Form, form.value, {
                    default: () => [
                      createVNode(
                        'form',
                        {
                          class: 'ingestion-form',
                          onSubmit: form.value.handleSubmit(handleSubmit)
                        },
                        [
                          createVNode(
                            FormField,
                            {
                              control: form.value.control,
                              name: 'pipelineId',
                              render: ({ field }: { field: any }) =>
                                createVNode(FormItem, null, {
                                  default: () => [
                                    createVNode(FormLabel, null, {
                                      default: () => ['流水线']
                                    }),
                                    createVNode(
                                      Select,
                                      {
                                        modelValue: field.value,
                                        'onUpdate:modelValue': field.onChange
                                      },
                                      {
                                        default: () => [
                                          createVNode(FormControl, null, {
                                            default: () => [
                                              createVNode(SelectTrigger, null, {
                                                default: () => [
                                                  createVNode(
                                                    SelectValue,
                                                    {
                                                      placeholder: '选择流水线'
                                                    },
                                                    null
                                                  )
                                                ]
                                              })
                                            ]
                                          }),
                                          createVNode(SelectContent, null, {
                                            default: () => [
                                              componentProps.pipelineOptions.map((pipeline) =>
                                                createVNode(
                                                  SelectItem,
                                                  {
                                                    key: pipeline.id,
                                                    value: pipeline.id
                                                  },
                                                  {
                                                    default: () => [pipeline.name]
                                                  }
                                                )
                                              )
                                            ]
                                          })
                                        ]
                                      }
                                    ),
                                    createVNode(FormMessage, null, null)
                                  ]
                                })
                            },
                            null
                          ),
                          createVNode(
                            'div',
                            {
                              class: 'ingestion-grid'
                            },
                            [
                              createVNode(
                                FormField,
                                {
                                  control: form.value.control,
                                  name: 'sourceType',
                                  render: ({ field }: { field: any }) =>
                                    createVNode(FormItem, null, {
                                      default: () => [
                                        createVNode(FormLabel, null, {
                                          default: () => ['来源类型']
                                        }),
                                        createVNode(
                                          Select,
                                          {
                                            modelValue: field.value,
                                            'onUpdate:modelValue': field.onChange
                                          },
                                          {
                                            default: () => [
                                              createVNode(FormControl, null, {
                                                default: () => [
                                                  createVNode(SelectTrigger, null, {
                                                    default: () => [
                                                      createVNode(
                                                        SelectValue,
                                                        {
                                                          placeholder: '选择来源'
                                                        },
                                                        null
                                                      )
                                                    ]
                                                  })
                                                ]
                                              }),
                                              createVNode(SelectContent, null, {
                                                default: () => [
                                                  SOURCE_OPTIONS.map((option) =>
                                                    createVNode(
                                                      SelectItem,
                                                      {
                                                        key: option.value,
                                                        value: option.value
                                                      },
                                                      {
                                                        default: () => [option.label]
                                                      }
                                                    )
                                                  )
                                                ]
                                              })
                                            ]
                                          }
                                        ),
                                        createVNode(FormMessage, null, null)
                                      ]
                                    })
                                },
                                null
                              ),
                              isLocalFile.value
                                ? createVNode(FormItem, null, {
                                    default: () => [
                                      createVNode(FormLabel, null, {
                                        default: () => ['本地文件']
                                      }),
                                      createVNode(FormControl, null, {
                                        default: () => [
                                          createVNode(
                                            Input,
                                            {
                                              type: 'file',
                                              onChange: (event: Event) =>
                                                setLocalFile(
                                                  (event.target as HTMLInputElement).files?.[0] || null
                                                )
                                            },
                                            null
                                          )
                                        ]
                                      })
                                    ]
                                  })
                                : createVNode(
                                    FormField,
                                    {
                                      control: form.value.control,
                                      name: 'fileName',
                                      render: ({ field }: { field: any }) =>
                                        createVNode(FormItem, null, {
                                          default: () => [
                                            createVNode(FormLabel, null, {
                                              default: () => ['文件名（可选）']
                                            }),
                                            createVNode(FormControl, null, {
                                              default: () => [
                                                createVNode(
                                                  Input,
                                                  mergeProps(
                                                    {
                                                      placeholder: '例如：doc.md'
                                                    },
                                                    field
                                                  ),
                                                  null
                                                )
                                              ]
                                            }),
                                            createVNode(FormMessage, null, null)
                                          ]
                                        })
                                    },
                                    null
                                  )
                            ]
                          ),
                          isLocalFile.value
                            ? null
                            : createVNode(
                                FormField,
                                {
                                  control: form.value.control,
                                  name: 'location',
                                  render: ({ field }: { field: any }) =>
                                    createVNode(FormItem, null, {
                                      default: () => [
                                        createVNode(FormLabel, null, {
                                          default: () => ['来源地址']
                                        }),
                                        createVNode(FormControl, null, {
                                          default: () => [
                                            createVNode(
                                              Input,
                                              mergeProps(
                                                {
                                                  placeholder: sourceMeta.locationPlaceholder
                                                },
                                                field
                                              ),
                                              null
                                            )
                                          ]
                                        }),
                                        createVNode(FormDescription, null, {
                                          default: () => [sourceMeta.locationHint]
                                        }),
                                        createVNode(FormMessage, null, null)
                                      ]
                                    })
                                },
                                null
                              ),
                          showCredentials.value
                            ? createVNode(
                                FormField,
                                {
                                  control: form.value.control,
                                  name: 'credentialsJson',
                                  render: ({ field }: { field: any }) =>
                                    createVNode(FormItem, null, {
                                      default: () => [
                                        createVNode(FormLabel, null, {
                                          default: () => ['访问凭证（JSON，可选）']
                                        }),
                                        createVNode(FormControl, null, {
                                          default: () => [
                                            createVNode(
                                              Textarea,
                                              mergeProps(
                                                {
                                                  placeholder:
                                                    sourceMeta.credentialsHint || '{"token":"xxx"}',
                                                  rows: 4
                                                },
                                                field
                                              ),
                                              null
                                            )
                                          ]
                                        }),
                                        sourceMeta.credentialsHint
                                          ? createVNode(FormDescription, null, {
                                              default: () => ['示例：', sourceMeta.credentialsHint]
                                            })
                                          : null,
                                        createVNode(FormMessage, null, null)
                                      ]
                                    })
                                },
                                null
                              )
                            : null,
                          createVNode(
                            FormField,
                            {
                              control: form.value.control,
                              name: 'metadataJson',
                              render: ({ field }: { field: any }) =>
                                createVNode(FormItem, null, {
                                  default: () => [
                                    createVNode(FormLabel, null, {
                                      default: () => ['任务元数据（JSON，可选）']
                                    }),
                                    createVNode(FormControl, null, {
                                      default: () => [
                                        createVNode(
                                          Textarea,
                                          mergeProps(
                                            {
                                              placeholder: '{"source":"manual"}',
                                              rows: 4
                                            },
                                            field
                                          ),
                                          null
                                        )
                                      ]
                                    }),
                                    createVNode(FormMessage, null, null)
                                  ]
                                })
                            },
                            null
                          ),
                          createVNode(DialogFooter, null, {
                            default: () => [
                              createVNode(
                                Button,
                                {
                                  type: 'button',
                                  variant: 'outline',
                                  onClick: () => componentProps.onOpenChange(false),
                                  disabled: saving.value
                                },
                                {
                                  default: () => ['取消']
                                }
                              ),
                              createVNode(
                                Button,
                                {
                                  type: 'submit',
                                  disabled: saving.value
                                },
                                {
                                  default: () => [saving.value ? '创建中...' : '创建任务']
                                }
                              )
                            ]
                          })
                        ]
                      )
                    ]
                  })
                ]
              }
            )
          ]
        }
      )
    }
  },
  {
    name: 'TaskDialog',
    inheritAttrs: false,
    props: ['open', 'pipelineOptions', 'onOpenChange', 'onSubmit', 'onUpload']
  }
)
interface UploadDialogProps {
  open: boolean
  pipelineOptions: IngestionPipeline[]
  onOpenChange: (open: boolean) => void
  onSubmit: (pipelineId: string, file: File) => Promise<void>
}
const UploadDialog = defineComponent(
  (componentProps: UploadDialogProps) => {
    const pipelineId = shallowRef(componentProps.pipelineOptions[0]?.id || ''),
      setPipelineId = refSetter(pipelineId)
    const file = shallowRef<File | null>(null),
      setFile = refSetter(file)
    const saving = shallowRef(false),
      setSaving = refSetter(saving)
    const maxFileSize = shallowRef<number>(50 * 1024 * 1024),
      setMaxFileSize = refSetter(maxFileSize)
    const handleSubmit = async () => {
      if (!pipelineId.value) {
        toast.error('请选择流水线')
        return
      }
      if (!file.value) {
        toast.error('请选择文件')
        return
      }
      if (file.value.size > maxFileSize.value) {
        const sizeMB = Math.floor(maxFileSize.value / 1024 / 1024)
        toast.error(`上传文件大小超过限制，最大允许 ${sizeMB}MB`)
        return
      }
      setSaving(true)
      try {
        await componentProps.onSubmit(pipelineId.value, file.value)
      } catch (error) {
        toast.error(getErrorMessage(error, '上传失败'))
        console.error(error)
      } finally {
        setSaving(false)
      }
    }
    watchEffectWithCleanup(
      () => {
        if (componentProps.open) {
          setPipelineId(componentProps.pipelineOptions[0]?.id || '')
          setFile(null)
          getSystemSettings()
            .then((settings) => setMaxFileSize(settings.upload.maxFileSize))
            .catch(() => {})
        }
      },
      () => [componentProps.open, componentProps.pipelineOptions]
    )
    return () => {
      return createVNode(
        Dialog,
        {
          open: componentProps.open,
          'onUpdate:open': componentProps.onOpenChange
        },
        {
          default: () => [
            createVNode(
              DialogContent,
              {
                className: 'ingestion-dialog-content-3'
              },
              {
                default: () => [
                  createVNode(DialogHeader, null, {
                    default: () => [
                      createVNode(DialogTitle, null, {
                        default: () => ['上传文件并进入通道']
                      }),
                      createVNode(DialogDescription, null, {
                        default: () => ['上传文件后立即触发通道任务']
                      })
                    ]
                  }),
                  createVNode(
                    'div',
                    {
                      class: 'ingestion-form'
                    },
                    [
                      createVNode('div', null, [
                        createVNode(
                          'label',
                          {
                            class: 'ingestion-section'
                          },
                          [createTextVNode('流水线')]
                        ),
                        createVNode(
                          Select,
                          {
                            modelValue: pipelineId.value,
                            'onUpdate:modelValue': setPipelineId
                          },
                          {
                            default: () => [
                              createVNode(
                                SelectTrigger,
                                {
                                  className: 'ingestion-select-trigger'
                                },
                                {
                                  default: () => [
                                    createVNode(
                                      SelectValue,
                                      {
                                        placeholder: '选择流水线'
                                      },
                                      null
                                    )
                                  ]
                                }
                              ),
                              createVNode(SelectContent, null, {
                                default: () => [
                                  componentProps.pipelineOptions.map((pipeline) =>
                                    createVNode(
                                      SelectItem,
                                      {
                                        key: pipeline.id,
                                        value: pipeline.id
                                      },
                                      {
                                        default: () => [pipeline.name]
                                      }
                                    )
                                  )
                                ]
                              })
                            ]
                          }
                        )
                      ]),
                      createVNode('div', null, [
                        createVNode(
                          'label',
                          {
                            class: 'ingestion-section'
                          },
                          [createTextVNode('文件')]
                        ),
                        createVNode(
                          Input,
                          {
                            type: 'file',
                            className: 'ingestion-select-trigger',
                            onChange: (event: Event) =>
                              setFile((event.target as HTMLInputElement).files?.[0] || null)
                          },
                          null
                        )
                      ])
                    ]
                  ),
                  createVNode(DialogFooter, null, {
                    default: () => [
                      createVNode(
                        Button,
                        {
                          variant: 'outline',
                          onClick: () => componentProps.onOpenChange(false),
                          disabled: saving.value
                        },
                        {
                          default: () => ['取消']
                        }
                      ),
                      createVNode(
                        Button,
                        {
                          onClick: handleSubmit,
                          disabled: saving.value
                        },
                        {
                          default: () => [saving.value ? '上传中...' : '上传']
                        }
                      )
                    ]
                  })
                ]
              }
            )
          ]
        }
      )
    }
  },
  {
    name: 'UploadDialog',
    inheritAttrs: false,
    props: ['open', 'pipelineOptions', 'onOpenChange', 'onSubmit']
  }
)
interface TaskDetailDialogProps {
  open: boolean
  taskId: string | null
  onOpenChange: (open: boolean) => void
}
const TaskDetailDialog = defineComponent(
  (componentProps: TaskDetailDialogProps) => {
    const task = shallowRef<IngestionTask | null>(null),
      setTask = refSetter(task)
    const nodes = shallowRef<IngestionTaskNode[]>([]),
      setNodes = refSetter(nodes)
    const loading = shallowRef(false),
      setLoading = refSetter(loading)
    watchEffectWithCleanup(
      () => {
        const taskId = componentProps.taskId
        if (!componentProps.open || !taskId) return
        let active = true
        const load = async () => {
          setLoading(true)
          try {
            const [detail, nodeLogs] = await Promise.all([
              getIngestionTask(taskId),
              getIngestionTaskNodes(taskId)
            ])
            if (!active) return
            setTask(detail)
            setNodes(nodeLogs || [])
          } catch (error) {
            toast.error(getErrorMessage(error, '加载任务详情失败'))
            console.error(error)
          } finally {
            if (active) setLoading(false)
          }
        }
        load()
        return () => {
          active = false
        }
      },
      () => [componentProps.open, componentProps.taskId]
    )
    return () => {
      const taskDetail = task.value
      return createVNode(
        Dialog,
        {
          open: componentProps.open,
          'onUpdate:open': componentProps.onOpenChange
        },
        {
          default: () => [
            createVNode(
              DialogContent,
              {
                className: 'sidebar-scroll ingestion-dialog-content-4'
              },
              {
                default: () => [
                  createVNode(DialogHeader, null, {
                    default: () => [
                      createVNode(DialogTitle, null, {
                        default: () => ['任务详情']
                      }),
                      createVNode(DialogDescription, null, {
                        default: () => [componentProps.taskId || '']
                      })
                    ]
                  }),
                  loading.value || !taskDetail
                    ? createVNode(
                        'div',
                        {
                          class: 'ingestion-section-6'
                        },
                        [createTextVNode('加载中...')]
                      )
                    : createVNode(
                        'div',
                        {
                          class: 'ingestion-stack-5'
                        },
                        [
                          createVNode(
                            'div',
                            {
                              class: 'ingestion-grid'
                            },
                            [
                              createVNode(
                                'div',
                                {
                                  class: 'ingestion-stack-2'
                                },
                                [
                                  createVNode(
                                    'div',
                                    {
                                      class: 'ingestion-row-2'
                                    },
                                    [
                                      createVNode(
                                        Badge,
                                        {
                                          variant: statusBadgeVariant(taskDetail.status)
                                        },
                                        {
                                          default: () => [taskDetail.status || '-']
                                        }
                                      ),
                                      taskDetail.errorMessage
                                        ? createVNode(
                                            Badge,
                                            {
                                              variant: 'destructive'
                                            },
                                            {
                                              default: () => ['error']
                                            }
                                          )
                                        : null
                                    ]
                                  ),
                                  createVNode(
                                    'div',
                                    {
                                      class: 'ingestion-label'
                                    },
                                    [createTextVNode('Pipeline: '), taskDetail.pipelineId]
                                  ),
                                  createVNode(
                                    'div',
                                    {
                                      class: 'ingestion-label'
                                    },
                                    [
                                      createTextVNode('Source: '),
                                      taskDetail.sourceType || '-',
                                      createTextVNode(' '),
                                      taskDetail.sourceFileName || taskDetail.sourceLocation || ''
                                    ]
                                  ),
                                  createVNode(
                                    'div',
                                    {
                                      class: 'ingestion-label'
                                    },
                                    [createTextVNode('Chunks: '), taskDetail.chunkCount ?? '-']
                                  )
                                ]
                              ),
                              createVNode(
                                'div',
                                {
                                  class: 'ingestion-stack-6'
                                },
                                [
                                  createVNode('div', null, [
                                    createTextVNode('Created: '),
                                    formatDate(taskDetail.createTime)
                                  ]),
                                  createVNode('div', null, [
                                    createTextVNode('Started: '),
                                    formatDate(taskDetail.startedAt)
                                  ]),
                                  createVNode('div', null, [
                                    createTextVNode('Completed: '),
                                    formatDate(taskDetail.completedAt)
                                  ])
                                ]
                              )
                            ]
                          ),
                          taskDetail.errorMessage
                            ? createVNode(
                                'div',
                                {
                                  class:
                                    'ingestion-section-7'
                                },
                                [taskDetail.errorMessage]
                              )
                            : null,
                          createVNode('div', null, [
                            createVNode(
                              'h3',
                              {
                                class: 'ingestion-section'
                              },
                              [createTextVNode('任务元数据')]
                            ),
                            createVNode(
                              'pre',
                              {
                                class: 'ingestion-pre-2'
                              },
                              [stringifyJson(taskDetail.metadata)]
                            )
                          ]),
                          createVNode('div', null, [
                            createVNode(
                              'h3',
                              {
                                class: 'ingestion-section'
                              },
                              [createTextVNode('节点执行日志')]
                            ),
                            nodes.value.length === 0
                              ? createVNode(
                                  'div',
                                  {
                                    class: 'ingestion-section-8'
                                  },
                                  [createTextVNode('暂无节点日志')]
                                )
                              : createVNode(
                                  Table,
                                  {
                                    className: 'ingestion-table-2'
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
                                                  className: 'ingestion-table-head-5'
                                                },
                                                {
                                                  default: () => ['节点']
                                                }
                                              ),
                                              createVNode(
                                                TableHead,
                                                {
                                                  className: 'ingestion-table-head-3'
                                                },
                                                {
                                                  default: () => ['类型']
                                                }
                                              ),
                                              createVNode(
                                                TableHead,
                                                {
                                                  className: 'ingestion-table-head-6'
                                                },
                                                {
                                                  default: () => ['状态']
                                                }
                                              ),
                                              createVNode(
                                                TableHead,
                                                {
                                                  className: 'ingestion-table-head-7'
                                                },
                                                {
                                                  default: () => ['耗时']
                                                }
                                              ),
                                              createVNode(TableHead, null, {
                                                default: () => ['消息']
                                              })
                                            ]
                                          })
                                        ]
                                      }),
                                      createVNode(TableBody, null, {
                                        default: () => [
                                          nodes.value.map((node) =>
                                            createVNode(
                                              TableRow,
                                              {
                                                key: node.id
                                              },
                                              {
                                                default: () => [
                                                  createVNode(
                                                    TableCell,
                                                    {
                                                      className: 'ingestion-table-cell'
                                                    },
                                                    {
                                                      default: () => [node.nodeId]
                                                    }
                                                  ),
                                                  createVNode(TableCell, null, {
                                                    default: () => [node.nodeType]
                                                  }),
                                                  createVNode(TableCell, null, {
                                                    default: () => [
                                                      createVNode(
                                                        Badge,
                                                        {
                                                          variant: nodeStatusVariant(node.status)
                                                        },
                                                        {
                                                          default: () => [node.status || '-']
                                                        }
                                                      )
                                                    ]
                                                  }),
                                                  createVNode(TableCell, null, {
                                                    default: () => [node.durationMs ?? '-', ' ms']
                                                  }),
                                                  createVNode(TableCell, null, {
                                                    default: () => [
                                                      createVNode(
                                                        'div',
                                                        {
                                                          class: 'ingestion-label-2'
                                                        },
                                                        [node.message || node.errorMessage || '-']
                                                      )
                                                    ]
                                                  })
                                                ]
                                              }
                                            )
                                          )
                                        ]
                                      })
                                    ]
                                  }
                                )
                          ])
                        ]
                      )
                ]
              }
            )
          ]
        }
      )
    }
  },
  {
    name: 'TaskDetailDialog',
    inheritAttrs: false,
    props: ['open', 'taskId', 'onOpenChange']
  }
)
const route = useRoute()
const router = useRouter()
const tabParam = computed(() => (Array.isArray(route.query.tab) ? route.query.tab[0] : route.query.tab))
const replaceTab = (tab: 'pipelines' | 'tasks') =>
  router.replace({
    name: 'Ingestion',
    query: {
      tab
    },
    hash: route.hash
  })
const activeTab = shallowRef<'pipelines' | 'tasks'>(
    (() => (tabParam.value === 'tasks' ? 'tasks' : 'pipelines'))()
  ),
  setActiveTab = refSetter(activeTab)
const pipelinePage = shallowRef<PageResult<IngestionPipeline> | null>(null),
  setPipelinePage = refSetter(pipelinePage)
const pipelineKeyword = shallowRef(''),
  setPipelineKeyword = refSetter(pipelineKeyword)
const pipelineSearch = shallowRef(''),
  setPipelineSearch = refSetter(pipelineSearch)
const pipelinePageNo = shallowRef(1),
  setPipelinePageNo = refSetter(pipelinePageNo)
const pipelineLoading = shallowRef(false),
  setPipelineLoading = refSetter(pipelineLoading)
const pipelineDialog = shallowRef<{
    open: boolean
    mode: 'create' | 'edit'
    pipeline: IngestionPipeline | null
  }>({
    open: false,
    mode: 'create',
    pipeline: null
  }),
  setPipelineDialog = refSetter(pipelineDialog)
const pipelineNodesDialog = shallowRef<{
    open: boolean
    pipeline: IngestionPipeline | null
  }>({
    open: false,
    pipeline: null
  }),
  setPipelineNodesDialog = refSetter(pipelineNodesDialog)
const pipelineDeleteTarget = shallowRef<IngestionPipeline | null>(null),
  setPipelineDeleteTarget = refSetter(pipelineDeleteTarget)
const pipelineOptions = shallowRef<IngestionPipeline[]>([]),
  setPipelineOptions = refSetter(pipelineOptions)
const taskPage = shallowRef<PageResult<IngestionTask> | null>(null),
  setTaskPage = refSetter(taskPage)
const taskStatus = shallowRef<string | undefined>(undefined),
  setTaskStatus = refSetter(taskStatus)
const taskPageNo = shallowRef(1),
  setTaskPageNo = refSetter(taskPageNo)
const taskLoading = shallowRef(false),
  setTaskLoading = refSetter(taskLoading)
const taskDialogOpen = shallowRef(false),
  setTaskDialogOpen = refSetter(taskDialogOpen)
const uploadDialogOpen = shallowRef(false),
  setUploadDialogOpen = refSetter(uploadDialogOpen)
const taskDetail = shallowRef<{
    open: boolean
    taskId: string | null
  }>({
    open: false,
    taskId: null
  }),
  setTaskDetail = refSetter(taskDetail)
const pipelines = computed(() => pipelinePage.value?.records || [])
const tasks = computed(() => taskPage.value?.records || [])
const loadPipelines = async (pageNo = pipelinePageNo.value, keyword = pipelineKeyword.value) => {
  setPipelineLoading(true)
  try {
    const data = await getIngestionPipelines(pageNo, PIPELINE_PAGE_SIZE, keyword || undefined)
    setPipelinePage(data)
  } catch (error) {
    toast.error(getErrorMessage(error, '加载流水线失败'))
    console.error(error)
  } finally {
    setPipelineLoading(false)
  }
}
const loadPipelineOptions = async () => {
  try {
    const data = await getIngestionPipelines(1, 200)
    setPipelineOptions(data.records || [])
  } catch (error) {
    console.error(error)
  }
}
const loadTasks = async (pageNo = taskPageNo.value, status = taskStatus.value) => {
  setTaskLoading(true)
  try {
    const data = await getIngestionTasks(pageNo, TASK_PAGE_SIZE, status)
    setTaskPage(data)
  } catch (error) {
    toast.error(getErrorMessage(error, '加载任务失败'))
    console.error(error)
  } finally {
    setTaskLoading(false)
  }
}
const handleTabChange = (next: 'pipelines' | 'tasks') => {
  setActiveTab(next)
  void replaceTab(next)
}
const handlePipelineSearch = () => {
  setPipelinePageNo(1)
  setPipelineKeyword(pipelineSearch.value.trim())
}
const handlePipelineRefresh = () => {
  setPipelinePageNo(1)
  loadPipelines(1, pipelineKeyword.value)
  loadPipelineOptions()
}
const handleTaskRefresh = () => {
  setTaskPageNo(1)
  loadTasks(1, taskStatus.value)
  loadPipelineOptions()
}
const handlePipelineDelete = async () => {
  if (!pipelineDeleteTarget.value) return
  try {
    await deleteIngestionPipeline(pipelineDeleteTarget.value.id)
    toast.success('删除成功')
    setPipelineDeleteTarget(null)
    await loadPipelines(1, pipelineKeyword.value)
    await loadPipelineOptions()
  } catch (error) {
    toast.error(getErrorMessage(error, '删除失败'))
    console.error(error)
  }
}
const openPipelineNodes = async (pipeline: IngestionPipeline) => {
  try {
    const detail = await getIngestionPipeline(pipeline.id)
    setPipelineNodesDialog({
      open: true,
      pipeline: detail
    })
  } catch (error) {
    toast.error(getErrorMessage(error, '获取流水线详情失败'))
    console.error(error)
  }
}
const taskStatusLabel = (status?: string | null) => (status ? status.toLowerCase() : 'unknown')
watchEffectWithCleanup(
  () => {
    loadPipelines()
  },
  () => [loadPipelines]
)
watchEffectWithCleanup(
  () => {
    loadTasks()
  },
  () => [loadTasks]
)
mountEffect(() => {
  loadPipelineOptions()
})
watchEffectWithCleanup(
  () => {
    if (tabParam.value === 'tasks' || tabParam.value === 'pipelines') {
      setActiveTab(tabParam.value)
      return
    }
    void replaceTab('pipelines')
  },
  () => [tabParam.value]
)
</script>

<template>
  <div class="admin-page">
    <div class="admin-page-header">
      <div>
        <h1 class="admin-page-title">数据通道</h1>
        <p class="admin-page-subtitle">管理通道流水线与任务执行情况</p>
      </div>
      <div class="admin-page-actions">
        <Button
          :variant="activeTab === 'pipelines' ? 'default' : 'outline'"
          size="sm"
          @click="() => handleTabChange('pipelines')"
        >
          <FolderKanban class="ingestion-plus" />
          流水线
        </Button>
        <Button
          :variant="activeTab === 'tasks' ? 'default' : 'outline'"
          size="sm"
          @click="() => handleTabChange('tasks')"
        >
          <ClipboardList class="ingestion-plus" />
          任务
        </Button>
      </div>
    </div>
    <template v-if="activeTab === 'pipelines'">
      <Card>
        <CardHeader>
          <div class="ingestion-stack-7">
            <div>
              <CardTitle>通道流水线</CardTitle>
              <CardDescription>配置节点顺序与处理逻辑</CardDescription>
            </div>
            <div class="ingestion-row-4">
              <Input
                :value="pipelineSearch"
                :onInput="(event: Event) => setPipelineSearch((event.target as HTMLInputElement).value)"
                placeholder="搜索流水线名称"
                className="ingestion-input"
              />
              <Button variant="outline" @click="handlePipelineSearch">搜索</Button>
              <Button variant="outline" @click="handlePipelineRefresh">
                <RefreshCw class="ingestion-plus" />
                刷新
              </Button>
              <Button
                className="admin-primary-gradient"
                @click="() => setPipelineDialog({ open: true, mode: 'create', pipeline: null })"
              >
                <Plus class="ingestion-plus" />
                新建流水线
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <template v-if="pipelineLoading">
            <div class="ingestion-section-9">加载中...</div>
          </template>
          <template v-else>
            <template v-if="pipelines.length === 0">
              <div class="ingestion-section-9">暂无流水线</div>
            </template>
            <template v-else>
              <Table className="ingestion-table-3">
                <TableHeader>
                  <TableRow>
                    <TableHead className="ingestion-table-head-8">名称</TableHead>
                    <TableHead>描述</TableHead>
                    <TableHead className="ingestion-table-head-9">节点数</TableHead>
                    <TableHead className="ingestion-table-head-3">负责人</TableHead>
                    <TableHead className="ingestion-table-head-10">更新时间</TableHead>
                    <TableHead className="ingestion-table-head-11">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-for="pipeline in pipelines" :key="pipeline.id">
                    <TableCell className="ingestion-table-cell-2">{{ pipeline.name }}</TableCell>
                    <TableCell className="ingestion-table-cell-3">{{
                      pipeline.description || '-'
                    }}</TableCell>
                    <TableCell>{{ pipeline.nodes?.length ?? 0 }}</TableCell>
                    <TableCell>{{ pipeline.createdBy || '-' }}</TableCell>
                    <TableCell>
                      <RelativeTime :value="pipeline.updateTime" />
                    </TableCell>
                    <TableCell className="ingestion-table-cell-4">
                      <div class="ingestion-row-5">
                        <Button size="sm" variant="outline" @click="() => openPipelineNodes(pipeline)"
                          >查看节点</Button
                        >
                        <Button
                          size="sm"
                          variant="outline"
                          @click="() => setPipelineDialog({ open: true, mode: 'edit', pipeline })"
                        >
                          <Pencil class="mr-0.1 ingestion-pencil" />
                          编辑
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="ingestion-button"
                          @click="() => setPipelineDeleteTarget(pipeline)"
                        >
                          <Trash2 class="mr-0.1 ingestion-pencil" />
                          删除
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </template>
          </template>
          <Pagination
            :current="pipelinePage?.current || 1"
            :pages="pipelinePage?.pages || 1"
            :total="pipelinePage?.total || 0"
            @prev="() => setPipelinePageNo((prev) => Math.max(1, prev - 1))"
            @next="() => setPipelinePageNo((prev) => Math.min(pipelinePage?.pages || 1, prev + 1))"
          />
        </CardContent>
      </Card>
    </template>
    <template v-else>
      <Card>
        <CardHeader>
          <div class="ingestion-stack-7">
            <div>
              <CardTitle>通道任务</CardTitle>
              <CardDescription>监控执行状态与节点日志</CardDescription>
            </div>
            <div class="ingestion-row-6">
              <Select
                :modelValue="taskStatus || 'all'"
                :onUpdate:modelValue="
                  (value: string) => {
                    setTaskPageNo(1)
                    setTaskStatus(value === 'all' ? undefined : value)
                  }
                "
              >
                <SelectTrigger className="ingestion-table-head-5">
                  <SelectValue placeholder="任务状态" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部状态</SelectItem>
                  <SelectItem v-for="option in STATUS_OPTIONS" :key="option.value" :value="option.value">{{
                    option.label
                  }}</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" @click="handleTaskRefresh">
                <RefreshCw class="ingestion-plus" />
                刷新
              </Button>
              <Button variant="outline" @click="() => setUploadDialogOpen(true)">
                <FileUp class="ingestion-plus" />
                上传文件
              </Button>
              <Button className="admin-primary-gradient" @click="() => setTaskDialogOpen(true)">
                <Plus class="ingestion-plus" />
                新建任务
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <template v-if="taskLoading">
            <div class="ingestion-section-9">加载中...</div>
          </template>
          <template v-else>
            <template v-if="tasks.length === 0">
              <div class="ingestion-section-9">暂无任务</div>
            </template>
            <template v-else>
              <Table className="ingestion-table-4">
                <TableHeader>
                  <TableRow>
                    <TableHead className="ingestion-table-head-12">任务ID</TableHead>
                    <TableHead>来源</TableHead>
                    <TableHead className="ingestion-table-head-3">状态</TableHead>
                    <TableHead className="ingestion-table-head-3">负责人</TableHead>
                    <TableHead className="ingestion-table-head-9">分片数</TableHead>
                    <TableHead className="ingestion-table-head-10">创建时间</TableHead>
                    <TableHead className="ingestion-table-head-13">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow v-for="task in tasks" :key="task.id">
                    <TableCell className="ingestion-table-cell">{{ task.id }}</TableCell>
                    <TableCell>
                      <div class="ingestion-section-10">
                        <span class="ingestion-table-cell-2">{{ task.sourceType || '-' }}</span>
                        <span class="ingestion-table-cell-3"
                          >{{ ' ' }}{{ task.sourceFileName || task.sourceLocation || '' }}</span
                        >
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge :variant="statusBadgeVariant(task.status)">{{
                        taskStatusLabel(task.status)
                      }}</Badge>
                    </TableCell>
                    <TableCell>{{ task.createdBy || '-' }}</TableCell>
                    <TableCell>{{ task.chunkCount ?? '-' }}</TableCell>
                    <TableCell>
                      <RelativeTime :value="task.createTime" />
                    </TableCell>
                    <TableCell className="ingestion-table-cell-4">
                      <Button
                        size="sm"
                        variant="outline"
                        @click="() => setTaskDetail({ open: true, taskId: task.id })"
                        >查看详情</Button
                      >
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </template>
          </template>
          <Pagination
            :current="taskPage?.current || 1"
            :pages="taskPage?.pages || 1"
            :total="taskPage?.total || 0"
            @prev="() => setTaskPageNo((prev) => Math.max(1, prev - 1))"
            @next="() => setTaskPageNo((prev) => Math.min(taskPage?.pages || 1, prev + 1))"
          />
        </CardContent>
      </Card>
    </template>
    <PipelineDialog
      :open="pipelineDialog.open"
      :mode="pipelineDialog.mode"
      :pipeline="pipelineDialog.pipeline"
      :onOpenChange="(open: boolean) => setPipelineDialog((prev) => ({ ...prev, open }))"
      :onSubmit="
        async (payload: IngestionPipelinePayload, mode: 'create' | 'edit') => {
          if (mode === 'create') {
            await createIngestionPipeline(payload)
            toast.success('创建成功')
          } else if (pipelineDialog.pipeline) {
            await updateIngestionPipeline(pipelineDialog.pipeline.id, payload)
            toast.success('更新成功')
          }
          setPipelineDialog({ open: false, mode: 'create', pipeline: null })
          await loadPipelines(1, pipelineKeyword)
          await loadPipelineOptions()
        }
      "
    />
    <PipelineNodesDialog
      :open="pipelineNodesDialog.open"
      :pipeline="pipelineNodesDialog.pipeline"
      :onOpenChange="
        (open: boolean) =>
          setPipelineNodesDialog({ open, pipeline: open ? pipelineNodesDialog.pipeline : null })
      "
    />
    <AlertDialog
      :open="Boolean(pipelineDeleteTarget)"
      :onUpdate:open="(open: boolean) => (!open ? setPipelineDeleteTarget(null) : null)"
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>确认删除流水线？</AlertDialogTitle>
          <AlertDialogDescription
            >流水线 [{{ pipelineDeleteTarget?.name }}] 将被永久删除。</AlertDialogDescription
          >
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            @click="handlePipelineDelete"
            className="ingestion-alert-dialog-action"
            >删除</AlertDialogAction
          >
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <TaskDialog
      :open="taskDialogOpen"
      :pipelineOptions="pipelineOptions"
      @openChange="setTaskDialogOpen"
      :onSubmit="
        async (payload: IngestionTaskCreatePayload) => {
          const result = await createIngestionTask(payload)
          toast.success(`任务已创建：${result.taskId}`)
          setTaskDialogOpen(false)
          await loadTasks(1, taskStatus)
        }
      "
      :onUpload="
        async (pipelineId: string, file: File) => {
          const result = await uploadIngestionTask(pipelineId, file)
          toast.success(`上传成功：${result.taskId}`)
          setTaskDialogOpen(false)
          await loadTasks(1, taskStatus)
        }
      "
    />
    <UploadDialog
      :open="uploadDialogOpen"
      :pipelineOptions="pipelineOptions"
      @openChange="setUploadDialogOpen"
      :onSubmit="
        async (pipelineId: string, file: File) => {
          const result = await uploadIngestionTask(pipelineId, file)
          toast.success(`上传成功：${result.taskId}`)
          setUploadDialogOpen(false)
          await loadTasks(1, taskStatus)
        }
      "
    />
    <TaskDetailDialog
      :open="taskDetail.open"
      :taskId="taskDetail.taskId"
      :onOpenChange="(open: boolean) => setTaskDetail({ open, taskId: open ? taskDetail.taskId : null })"
    />
  </div>
</template>

<style scoped>
:global(.ingestion-row) {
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

:global(.ingestion-row-2) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:global(.ingestion-dialog-content) {
  max-height: 90vh;
  overflow-y: auto;
}

:global(.ingestion-form > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:global(.ingestion-row-3) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

:global(.ingestion-section) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
}

:global(.ingestion-section-2) {
  border-radius: 0.5rem;
  border-width: 1px;
  border-style: dashed;
  padding: 1.5rem;
  text-align: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.ingestion-stack > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:global(.ingestion-stack) {
  border-radius: 0.5rem;
  border-width: 1px;
  padding: 1rem;
}

:global(.ingestion-section-3) {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

:global(.ingestion-label) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.ingestion-button) {
  color: hsl(var(--destructive));
}

:global(.ingestion-button:hover) {
  color: hsl(var(--destructive));
}

:global(.ingestion-grid) {
  display: grid;
  gap: 1rem;
}

:global(.ingestion-stack-2 > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:global(.ingestion-section-4) {
  border-radius: 0.5rem;
  background-color: hsl(var(--muted) / 0.5);
  padding: 0.75rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.ingestion-plus) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:global(.ingestion-section-5) {
  border-radius: 0.375rem;
  border-width: 1px;
  border-style: dashed;
  padding: 0.75rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.ingestion-stack-3 > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.75rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.75rem * var(--tw-space-y-reverse));
}

:global(.ingestion-stack-4 > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.75rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.75rem * var(--tw-space-y-reverse));
}

:global(.ingestion-stack-4) {
  border-radius: 0.375rem;
  border-width: 1px;
  padding: 0.75rem;
}

:global(.ingestion-label-2) {
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.ingestion-dialog-content-2) {
  max-height: 90vh;
  overflow-y: auto;
}

:global(.ingestion-section-6) {
  padding-top: 1.5rem;
  padding-bottom: 1.5rem;
  text-align: center;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.ui-table-wrap) :deep(.ingestion-table) {
  min-width: 640px;
}

:global(.ingestion-table-head) {
  width: 60px;
}

:global(.ingestion-table-head-2) {
  width: 160px;
}

:global(.ingestion-table-head-3) {
  width: 120px;
}

:global(.ingestion-table-head-4) {
  width: 140px;
}

:global(.ingestion-table-cell) {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 0.75rem;
  line-height: 1rem;
}

:global(.ingestion-pre) {
  max-width: 280px;
  white-space: pre-wrap;
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.ingestion-select-trigger) {
  margin-top: 0.5rem;
}

:global(.ingestion-dialog-content-4) {
  max-height: 90vh;
  overflow-y: auto;
}

:global(.ingestion-stack-5 > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1.5rem * var(--tw-space-y-reverse));
}

:global(.ingestion-stack-6 > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:global(.ingestion-stack-6) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.ingestion-section-7) {
  border-radius: 0.5rem;
  border-width: 1px;
  border-color: hsl(var(--destructive) / 0.3);
  background-color: hsl(var(--destructive) / 0.05);
  padding: 0.75rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: hsl(var(--destructive));
}

:global(.ingestion-pre-2) {
  margin-top: 0.5rem;
  border-radius: 0.5rem;
  background-color: hsl(var(--muted));
  padding: 0.75rem;
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.ingestion-section-8) {
  margin-top: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.ui-table-wrap) :deep(.ingestion-table-2) {
  min-width: 720px;
}

:global(.ingestion-table-head-5) {
  width: 180px;
}

:global(.ingestion-table-head-6) {
  width: 100px;
}

:global(.ingestion-table-head-7) {
  width: 110px;
}

:where(.ingestion-stack-7):is(.ingestion-stack-7) {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

:where(.ingestion-row-4):is(.ingestion-row-4) {
  display: flex;
  flex: 1 1 0%;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
}

:where(.ingestion-input):is(.ingestion-input) {
  max-width: 20rem;
}

:where(.ingestion-section-9):is(.ingestion-section-9) {
  padding-top: 2.5rem;
  padding-bottom: 2.5rem;
  text-align: center;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.ui-table-wrap) :deep(.ingestion-table-3) {
  min-width: 920px;
}

:where(.ingestion-table-head-8):is(.ingestion-table-head-8) {
  width: 260px;
}

:where(.ingestion-table-head-9):is(.ingestion-table-head-9) {
  width: 90px;
}

:where(.ingestion-table-head-10):is(.ingestion-table-head-10) {
  width: 170px;
}

:where(.ingestion-table-head-11):is(.ingestion-table-head-11) {
  width: 180px;
  text-align: left;
}

:where(.ingestion-table-cell-2):is(.ingestion-table-cell-2) {
  font-weight: 500;
}

:where(.ingestion-table-cell-3):is(.ingestion-table-cell-3) {
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.ingestion-table-cell-4):is(.ingestion-table-cell-4) {
  text-align: right;
}

:where(.ingestion-row-5):is(.ingestion-row-5) {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

:where(.ingestion-pencil):is(.ingestion-pencil) {
  height: 1rem;
  width: 1rem;
}

:where(.ingestion-row-6):is(.ingestion-row-6) {
  display: flex;
  flex: 1 1 0%;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
}

:where(.ui-table-wrap) :deep(.ingestion-table-4) {
  min-width: 980px;
}

:where(.ingestion-table-head-12):is(.ingestion-table-head-12) {
  width: 220px;
}

:where(.ingestion-table-head-13):is(.ingestion-table-head-13) {
  width: 140px;
  text-align: left;
}

:where(.ingestion-section-10):is(.ingestion-section-10) {
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:where(.ingestion-alert-dialog-action):is(.ingestion-alert-dialog-action) {
  background-color: hsl(var(--destructive));
  color: hsl(var(--destructive-foreground));
}

@media (min-width: 640px) {
  :global(.ingestion-dialog-content) {
    max-width: 880px;
  }
}

@media (min-width: 640px) {
  :global(.ingestion-dialog-content-2) {
    max-width: 720px;
  }
}

@media (min-width: 640px) {
  :global(.ingestion-dialog-content-3) {
    max-width: 520px;
  }
}

@media (min-width: 640px) {
  :global(.ingestion-dialog-content-4) {
    max-width: 820px;
  }
}

@media (min-width: 768px) {
  :global(.ingestion-grid) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  :where(.ingestion-stack-7):is(.ingestion-stack-7) {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}
</style>
