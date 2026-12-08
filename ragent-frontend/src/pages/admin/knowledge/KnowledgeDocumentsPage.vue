<script setup lang="ts">
import { clearFocusOnDialogClose } from './dialogFocus'
defineOptions({
  name: 'KnowledgeDocumentsPage',
  inheritAttrs: false
})
import {
  createVNode,
  createTextVNode,
  Fragment,
  mergeProps,
  defineComponent,
  computed,
  shallowRef
} from 'vue'
import type { VNodeChild } from 'vue'
import { refSetter, mountEffect, watchEffectWithCleanup } from '@/composables/component'
import { useRoute, useRouter } from 'vue-router'
import {
  Check,
  ChevronDown,
  ChevronRight,
  FileUp,
  FileImage,
  Info,
  PlayCircle,
  RefreshCw,
  Trash2,
  Pencil,
  FileBarChart,
  X,
  Eye,
  MoreHorizontal,
  FileText,
  FileSpreadsheet,
  Link as LinkIcon,
  Download
} from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { zodResolver } from '@/composables/useForm'
import { useForm } from '@/composables/useForm'
import * as z from 'zod'
import { cn } from '@/lib/utils'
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
import { Button } from '@/components/ui/button.vue'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.vue'
import { Checkbox } from '@/components/ui/checkbox.vue'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog.vue'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu.vue'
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip.vue'
import RelativeTime from '@/components/common/RelativeTime.vue'
import { formatFullDateTime } from '@/utils/time'
import type {
  BudgetFieldSchema,
  KnowledgeBase,
  KnowledgeDocument,
  KnowledgeDocumentUploadPayload,
  KnowledgeDocumentChunkLog,
  PageResult,
  IngestionSpecSchema
} from '@/services/knowledgeService'
import {
  deleteDocument,
  enableDocument,
  getKnowledgeBase,
  getDocumentsPage,
  getDocument,
  updateDocument,
  startDocumentChunk,
  uploadDocument,
  getIngestionSpecSchema,
  getChunkLogsPage,
  fetchDocumentFile
} from '@/services/knowledgeService'
import { getIngestionPipelines, type IngestionPipeline } from '@/services/ingestionService'
import { getSystemSettings } from '@/services/settingsService'
import DocumentPreview from '@/components/document/DocumentPreview.vue'
import {
  isDocxType,
  isImageType,
  isPreviewableType,
  isSpreadsheetType
} from '@/components/document/previewFormats'
import { getErrorMessage } from '@/utils/error'
const PAGE_SIZE = 10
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
    value: 'failed',
    label: 'failed'
  },
  {
    value: 'success',
    label: 'success'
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
  }
]
const PROCESS_MODE_OPTIONS = [
  {
    value: 'chunk',
    label: '直接分块'
  },
  {
    value: 'pipeline',
    label: '数据通道'
  }
]

/**
 * schema 到达前的整篇不分块哨兵
 *
 * 与 FALLBACK_BUDGET 同理：真值由后端随 schema 下发（wholeDocumentSentinel），
 * 这里只负责 schema 未到达那一瞬间不算错，**不是**第二份真相源
 */
const NO_CHUNK_VALUE = -1
const noChunkValueOf = (schema: IngestionSpecSchema | null) =>
  schema?.wholeDocumentSentinel ?? NO_CHUNK_VALUE

/**
 * 预算字段的网格列数：字段数能被 3 整除就三列，否则两列
 *
 * 非表格文档是三个字段、恰好铺满一行；表格多一个「每块行数」，四个排三列就剩一个孤零零挂在第二行
 */
const budgetGridCols = (count: number) => (count % 3 === 0 ? 'knowledge-budget-grid-trio' : 'knowledge-budget-grid-pair')

/**
 * 预算字段的标签行：字段名 + 悬浮详解 + 建议区间
 *
 * 四个字段并排，长说明各占三行就是一堵墙，"调大调小会怎样"因此收进悬浮层；区间不另写一句话，
 * 直接排在标签右侧。展示的是建议值而非合法值——1 或 8192 合法但没人该这么填，摆出来只会误导，
 * 真正越界仍由后端 ChunkBudget 构造期拦下。标签本体由调用方传入：上传弹窗要 FormLabel
 * 关联输入框与错误态，详情弹窗只需一段静态文字
 */
const BudgetLabelRow = defineComponent(
  (
    componentProps: {
      field: BudgetFieldSchema
      children?: VNodeChild
    },
    { slots: componentSlots }
  ) => {
    return () => {
      return createVNode(
        'div',
        {
          class: 'knowledge-documents-row'
        },
        [
          componentSlots.default?.(),
          componentProps.field.detail
            ? createVNode(
                TooltipProvider,
                {
                  delayDuration: 200
                },
                {
                  default: () => [
                    createVNode(Tooltip, null, {
                      default: () => [
                        createVNode(
                          TooltipTrigger,
                          {
                            asChild: true
                          },
                          {
                            default: () => [
                              createVNode(
                                'button',
                                {
                                  type: 'button',
                                  tabindex: -1,
                                  'aria-label': `${componentProps.field.label}说明`,
                                  class: 'knowledge-documents-button'
                                },
                                [
                                  createVNode(
                                    Info,
                                    {
                                      class: 'knowledge-documents-info'
                                    },
                                    null
                                  )
                                ]
                              )
                            ]
                          }
                        ),
                        createVNode(
                          TooltipContent,
                          {
                            side: 'top',
                            className: 'knowledge-documents-tooltip-content'
                          },
                          {
                            default: () => [
                              createVNode(
                                'p',
                                {
                                  class: 'knowledge-documents-text'
                                },
                                [componentProps.field.detail]
                              )
                            ]
                          }
                        )
                      ]
                    })
                  ]
                }
              )
            : null,
          createVNode(
            'span',
            {
              class: 'knowledge-documents-label'
            },
            [
              createTextVNode('建议 '),
              componentProps.field.recommendedMin,
              createTextVNode(' ~ '),
              componentProps.field.recommendedMax
            ]
          )
        ]
      )
    }
  },
  {
    name: 'BudgetLabelRow',
    inheritAttrs: false,
    props: ['field']
  }
)

/**
 * 「高级设置」折叠头：块预算三个数字对绝大多数上传者是噪音，默认收起来
 */
const AdvancedToggle = defineComponent(
  (componentProps: { open: boolean; onToggle: () => void }) => {
    return () => {
      return createVNode(
        'button',
        {
          type: 'button',
          onClick: componentProps.onToggle,
          class:
            'knowledge-documents-button-2'
        },
        [
          componentProps.open
            ? createVNode(
                ChevronDown,
                {
                  class: 'knowledge-documents-chevron-down'
                },
                null
              )
            : createVNode(
                ChevronRight,
                {
                  class: 'knowledge-documents-chevron-down'
                },
                null
              ),
          createTextVNode('高级设置'),
          createVNode(
            'span',
            {
              class: 'knowledge-documents-label-2'
            },
            [createTextVNode('默认值适用于绝大多数文档')]
          )
        ]
      )
    }
  },
  {
    name: 'AdvancedToggle',
    inheritAttrs: false,
    props: ['open', 'onToggle']
  }
)

/**
 * schema 到达前的占位预算
 *
 * 真实默认值由后端 ingestion-spec-schema 下发并覆盖，提交时也只按 schema 字段取值，
 * 所以这里的数字不进任何一次落库。它只负责两件事：弹窗刚打开那一瞬间输入框不空着，
 * 以及 schema 拉取失败时表单校验不空转。值与后端 ChunkBudget.defaults() 保持一致，
 * 但**不是**第二份真相源
 */
const FALLBACK_BUDGET = {
  maxChars: '1024',
  overlapChars: '128',
  rowsPerChunk: '50',
  toleranceFactor: '3'
} as const

/**
 * 组装摄取配置 JSON：按后端下发的 schema 字段逐个取值，缺失取 schema 默认
 * <p>
 * 用户能配的只有档位与预算本身
 */
const buildIngestionSpec = (
  parseProfile: string,
  values: Record<string, string>,
  schema: IngestionSpecSchema | null,
  wholeDocument = false
): string => {
  const spec: Record<string, number | string> = {
    parseProfile
  }
  for (const field of schema?.budgetFields ?? []) {
    const raw = values[field.key]
    const parsed = raw === undefined || raw.trim() === '' ? NaN : Number(raw)
    spec[field.key] = Number.isFinite(parsed) ? parsed : field.defaultValue
  }
  // 「整篇不分块」是一个开关，哨兵只是它在线路上的编码——把这个值塞进表单状态，
  // 用户就会在输入框里看见一个 -1
  if (wholeDocument) {
    spec.maxChars = noChunkValueOf(schema)
  }
  return JSON.stringify(spec)
}
const parseIngestionSpec = (raw?: string | null): Record<string, unknown> => {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, unknown>
    }
    return {}
  } catch {
    return {}
  }
}
const statusDotClass = (status?: string | null) => {
  if (!status) return 'knowledge-status-unknown'
  const normalized = status.toLowerCase()
  if (normalized === 'success') return 'knowledge-status-ready'
  if (normalized === 'failed') return 'knowledge-status-failed'
  if (normalized === 'running') return 'knowledge-status-processing'
  if (normalized === 'pending') return 'knowledge-status-pending'
  return 'knowledge-status-unknown'
}
const formatSize = (size?: number | null) => {
  if (!size && size !== 0) return '-'
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${parseFloat((size / 1024).toFixed(1))} KB`
  if (size < 1024 * 1024 * 1024) return `${parseFloat((size / 1024 / 1024).toFixed(1))} MB`
  return `${parseFloat((size / 1024 / 1024 / 1024).toFixed(1))} GB`
}
const formatSourceLabel = (sourceType?: string | null) => {
  const normalized = sourceType?.toLowerCase()
  if (normalized === 'url') return 'Remote URL'
  if (normalized === 'file') return 'Local File'
  return '-'
}
const ProcessModeCell = defineComponent(
  (componentProps: {
    doc: KnowledgeDocument
    pipelineMap: Map<string, string>
    specSchema: IngestionSpecSchema | null
  }) => {
    const mode = computed(() => componentProps.doc.processMode?.toLowerCase())
    return () => {
      if (mode.value === 'chunk') {
        // 档位对该格式没区别时不提这一句：控件都藏了，这里再显示"复杂表格"只是同一个谎言换个出口
        // 历史数据里可能还留着当年选下的假值，按同一份门控挡掉
        const detail = hasParseProfileChoice(componentProps.specSchema, docExtOf(componentProps.doc))
          ? parseProfileLabelOf(
              componentProps.specSchema,
              readSpecValue(componentProps.doc.ingestionSpec, 'parseProfile')
            )
          : null
        const trigger = createVNode(
          'span',
          {
            class: 'knowledge-documents-label-3'
          },
          [createTextVNode('Chunk')]
        )
        if (!detail) return trigger
        return createVNode(
          TooltipProvider,
          {
            delayDuration: 300
          },
          {
            default: () => [
              createVNode(Tooltip, null, {
                default: () => [
                  createVNode(
                    TooltipTrigger,
                    {
                      asChild: true
                    },
                    {
                      default: () => [trigger]
                    }
                  ),
                  createVNode(TooltipContent, null, {
                    default: () => [
                      createVNode('p', null, [
                        componentProps.specSchema?.parseProfileLabel,
                        createTextVNode('：'),
                        detail
                      ])
                    ]
                  })
                ]
              })
            ]
          }
        )
      }
      if (mode.value === 'pipeline') {
        const pid = componentProps.doc.pipelineId ? String(componentProps.doc.pipelineId) : null
        const name = pid ? componentProps.pipelineMap.get(pid) : null
        return createVNode(
          TooltipProvider,
          {
            delayDuration: 300
          },
          {
            default: () => [
              createVNode(Tooltip, null, {
                default: () => [
                  createVNode(
                    TooltipTrigger,
                    {
                      asChild: true
                    },
                    {
                      default: () => [
                        createVNode(
                          'span',
                          {
                            class: 'knowledge-documents-label-3'
                          },
                          [createTextVNode('Data Pipeline')]
                        )
                      ]
                    }
                  ),
                  name
                    ? createVNode(TooltipContent, null, {
                        default: () => [createVNode('p', null, [name])]
                      })
                    : null
                ]
              })
            ]
          }
        )
      }
      return createVNode(
        'span',
        {
          class: 'knowledge-documents-label-4'
        },
        [createTextVNode('-')]
      )
    }
  },
  {
    name: 'ProcessModeCell',
    inheritAttrs: false,
    props: ['doc', 'pipelineMap', 'specSchema']
  }
)

/**
 * 档位展示名：label 由后端随 schema 下发，前端不留第二份
 * <p>
 * 前端再硬编码一份就与后端 schema 里的 label 成了同一句话的两个副本，
 * 改文案必漏一处
 */
const parseProfileLabelOf = (schema: IngestionSpecSchema | null, profile?: string | null) => {
  const normalized = profile?.toLowerCase()
  if (!normalized) return null
  return schema?.parseProfiles.find((option) => option.value === normalized)?.label ?? null
}

/**
 * 把摄取配置里的预算字段拍平成表单值：兼容后端 {budget:{...}} 与扁平两种形状
 */
const flattenBudget = (raw?: string | null): Record<string, unknown> => {
  const spec = parseIngestionSpec(raw)
  const nested = spec['budget']
  return nested && typeof nested === 'object'
    ? {
        ...spec,
        ...(nested as Record<string, unknown>)
      }
    : spec
}

/**
 * 从摄取配置 JSON 里读一个键：配置是后端归一化后的规整 JSON，读取不需要探测多个键名
 */
const readSpecValue = (raw: string | null | undefined, key: string): string | null => {
  const spec = parseIngestionSpec(raw)
  const nested = spec['budget']
  const value =
    spec[key] ??
    (nested && typeof nested === 'object' ? (nested as Record<string, unknown>)[key] : undefined)
  return value === undefined || value === null ? null : String(value)
}

// 表格类文件：按行切分 + key-val 嵌入，预算面板额外暴露"每块行数"
const TABLE_FILE_EXTS = ['xlsx', 'xls', 'csv']
const extOf = (name?: string | null) => name?.split('.').pop()?.toLowerCase() ?? ''
const isTableExt = (ext?: string | null) => !!ext && TABLE_FILE_EXTS.includes(ext.toLowerCase())

/**
 * 从链接取后缀：先剥掉 query 与 hash，再取末段路径的扩展名
 * 拿不到后缀（如 /download?id=1）就是空串，界面按"未知格式"处理
 */
const extOfUrl = (url?: string | null) => {
  const path = (url ?? '').trim().split(/[?#]/)[0]
  const lastSegment = path.split('/').pop() ?? ''
  return lastSegment.includes('.') ? extOf(lastSegment) : ''
}

/**
 * 已入库文档的格式后缀：落库的 fileType 优先，URL 文档首次拉取前还没有它，退回链接后缀
 */
const docExtOf = (doc?: KnowledgeDocument | null) =>
  doc?.fileType?.toLowerCase() || extOfUrl(doc?.sourceLocation)

/**
 * 该格式是否值得让用户选解析档位：清单由后端 schema 下发
 * 不在清单里的格式两档命中同一个解析器，摆出选项就是骗用户
 */
const hasParseProfileChoice = (schema: IngestionSpecSchema | null, ext?: string | null) =>
  !!ext && (schema?.parseProfileExtensions ?? []).includes(ext.toLowerCase())
const FILE_TYPE_MAP: Record<
  string,
  {
    icon: typeof FileText
    color: string
  }
> = {
  pdf: {
    icon: FileText,
    color: 'knowledge-file-pdf'
  },
  markdown: {
    icon: FileText,
    color: 'knowledge-file-document'
  },
  md: {
    icon: FileText,
    color: 'knowledge-file-document'
  },
  doc: {
    icon: FileText,
    color: 'knowledge-file-word'
  },
  docx: {
    icon: FileText,
    color: 'knowledge-file-word'
  },
  txt: {
    icon: FileText,
    color: 'knowledge-file-plain-text'
  },
  xlsx: {
    icon: FileSpreadsheet,
    color: 'knowledge-file-spreadsheet'
  },
  xls: {
    icon: FileSpreadsheet,
    color: 'knowledge-file-spreadsheet'
  },
  csv: {
    icon: FileSpreadsheet,
    color: 'knowledge-file-image'
  },
  image: {
    icon: FileImage,
    color: 'knowledge-file-image'
  },
  png: {
    icon: FileImage,
    color: 'knowledge-file-image'
  },
  jpg: {
    icon: FileImage,
    color: 'knowledge-file-image'
  },
  jpeg: {
    icon: FileImage,
    color: 'knowledge-file-image'
  },
  gif: {
    icon: FileImage,
    color: 'knowledge-file-image'
  },
  webp: {
    icon: FileImage,
    color: 'knowledge-file-image'
  },
  svg: {
    icon: FileImage,
    color: 'knowledge-file-image'
  }
}
function getFileTypeIcon(fileType?: string | null, sourceType?: string | null) {
  const match = fileType ? FILE_TYPE_MAP[fileType.toLowerCase()] : undefined
  if (match) return match
  return sourceType?.toLowerCase() === 'url'
    ? { icon: LinkIcon, color: 'knowledge-file-link' }
    : { icon: FileText, color: 'knowledge-file-generic' }
}
interface UploadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: KnowledgeDocumentUploadPayload) => Promise<void>
}
const uploadSchema = z
  .object({
    sourceType: z.enum(['file', 'url']),
    sourceLocation: z.string().optional(),
    scheduleEnabled: z.boolean(),
    scheduleCron: z.string().optional(),
    processMode: z.enum(['chunk', 'pipeline']),
    parseProfile: z.string().optional(),
    pipelineId: z.string().optional(),
    // 用户可控的全部自由度：块预算，字段与后端 schema 的 budgetFields 一一对应
    maxChars: z.string().optional(),
    overlapChars: z.string().optional(),
    rowsPerChunk: z.string().optional(),
    toleranceFactor: z.string().optional()
  })
  .superRefine((values, ctx) => {
    const isBlank = (value?: string) => !value || value.trim() === ''
    const requireNumber = (value: string | undefined, field: keyof typeof values, label: string) => {
      if (isBlank(value)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field],
          message: `请输入${label}`
        })
        return
      }
      if (Number.isNaN(Number(value))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field],
          message: `${label}必须是数字`
        })
      }
    }
    if (values.sourceType === 'url' && isBlank(values.sourceLocation)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['sourceLocation'],
        message: '请输入来源地址'
      })
    }
    if (values.scheduleEnabled && isBlank(values.scheduleCron)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['scheduleCron'],
        message: '请输入定时频率'
      })
    }
    if (values.processMode === 'chunk') {
      requireNumber(values.maxChars, 'maxChars', '块大小')
      requireNumber(values.overlapChars, 'overlapChars', '块重叠')
      requireNumber(values.toleranceFactor, 'toleranceFactor', '结构容忍倍数')
      // 重叠必须小于块大小，否则切分无法推进；非正数不是预算（整篇不分块走开关，不进表单），不参与该校验
      const maxChars = Number(values.maxChars)
      const overlap = Number(values.overlapChars)
      if (Number.isFinite(maxChars) && Number.isFinite(overlap) && maxChars > 0 && overlap >= maxChars) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['overlapChars'],
          message: '块重叠必须小于块大小'
        })
      }
    } else if (values.processMode === 'pipeline') {
      if (isBlank(values.pipelineId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['pipelineId'],
          message: '请选择数据通道'
        })
      }
    }
  })
type UploadFormValues = z.infer<typeof uploadSchema>

/**
 * 预算字段名：与后端 schema 的 key 一一对应
 */
type BudgetFieldName = 'maxChars' | 'overlapChars' | 'rowsPerChunk' | 'toleranceFactor'
const UploadDialog = defineComponent(
  (componentProps: UploadDialogProps) => {
    const file = shallowRef<File | null>(null),
      setFile = refSetter(file)
    const isDragging = shallowRef(false),
      setIsDragging = refSetter(isDragging)
    const fileInputRef = shallowRef<HTMLInputElement | null>(null)
    const saving = shallowRef(false),
      setSaving = refSetter(saving)
    const specSchema = shallowRef<IngestionSpecSchema | null>(null),
      setSpecSchema = refSetter(specSchema)
    const noChunk = shallowRef(false),
      setNoChunk = refSetter(noChunk)
    const showAdvanced = shallowRef(false),
      setShowAdvanced = refSetter(showAdvanced)
    const pipelines = shallowRef<IngestionPipeline[]>([]),
      setPipelines = refSetter(pipelines)
    const loadingPipelines = shallowRef(false),
      setLoadingPipelines = refSetter(loadingPipelines)
    const maxFileSize = shallowRef<number>(50 * 1024 * 1024),
      setMaxFileSize = refSetter(maxFileSize)
    const form = useForm<UploadFormValues>({
      resolver: zodResolver(uploadSchema),
      defaultValues: {
        sourceType: 'file',
        sourceLocation: '',
        scheduleEnabled: false,
        scheduleCron: '',
        processMode: 'chunk',
        parseProfile: 'fast',
        pipelineId: '',
        ...FALLBACK_BUDGET
      }
    })
    const sourceType = computed(() => form.watch('sourceType'))
    const processMode = computed(() => form.watch('processMode'))
    const parseProfile = computed(() => form.watch('parseProfile'))
    const scheduleEnabled = computed(() => form.watch('scheduleEnabled'))
    const sourceLocation = computed(() => form.watch('sourceLocation'))
    const isUrlSource = computed(() => sourceType.value === 'url')
    const isChunkMode = computed(() => processMode.value === 'chunk')
    const isPipelineMode = computed(() => processMode.value === 'pipeline')

    // 格式判定的唯一依据：本地文件取文件名后缀，远程来源取链接路径后缀
    const fileExt = computed(() =>
      isUrlSource.value ? extOfUrl(sourceLocation.value) : extOf(file.value?.name)
    )
    // 表格类：配置面板切到表格专属项
    const isTableType = computed(() => isTableExt(fileExt.value))
    // 档位选项：只对两档确实命中不同解析器的格式展示
    const showParseProfile = computed(() => hasParseProfileChoice(specSchema.value, fileExt.value))

    // 预算字段：表格类才需要"每块行数"
    const budgetFields = computed(() =>
      (specSchema.value?.budgetFields ?? []).filter(
        (field) => field.key !== 'rowsPerChunk' || isTableType.value
      )
    )
    const loadPipelines = async () => {
      setLoadingPipelines(true)
      try {
        const result = await getIngestionPipelines(1, 100)
        setPipelines(result.records || [])
      } catch (error) {
        console.error('加载Pipeline失败', error)
        toast.error('加载Pipeline失败')
      } finally {
        setLoadingPipelines(false)
      }
    }
    // 开关只切自己：哨兵不进表单状态，开启期间预算输入框是禁用的，
    // 于是也不需要"存一份原值再还原"那套腾挪
    const handleNoChunkToggle = () => setNoChunk((prev) => !prev)
    const handleSubmit = async (values: UploadFormValues) => {
      if (values.sourceType === 'file' && !file.value) {
        toast.error('请选择文件')
        return
      }
      if (values.sourceType === 'file' && file.value && file.value.size > maxFileSize.value) {
        const sizeMB = Math.floor(maxFileSize.value / 1024 / 1024)
        toast.error(`上传文件大小超过限制，最大允许 ${sizeMB}MB`)
        return
      }
      const budgetValues: Record<string, string> = {}
      for (const field of specSchema.value?.budgetFields ?? []) {
        budgetValues[field.key] = values[field.key as BudgetFieldName] ?? ''
      }
      const ingestionSpec =
        values.processMode === 'chunk'
          ? buildIngestionSpec(
              showParseProfile.value ? values.parseProfile || 'fast' : 'fast',
              budgetValues,
              specSchema.value,
              noChunk.value
            )
          : undefined
      setSaving(true)
      try {
        const payload: KnowledgeDocumentUploadPayload = {
          sourceType: values.sourceType,
          file: values.sourceType === 'file' ? file.value : null,
          sourceLocation: values.sourceType === 'url' ? (values.sourceLocation?.trim() ?? null) : null,
          scheduleEnabled: values.sourceType === 'url' ? values.scheduleEnabled : false,
          scheduleCron:
            values.sourceType === 'url' && values.scheduleEnabled
              ? (values.scheduleCron?.trim() ?? null)
              : null,
          processMode: values.processMode,
          ingestionSpec: ingestionSpec ?? null,
          pipelineId: values.processMode === 'pipeline' ? values.pipelineId : null
        }
        await componentProps.onSubmit(payload)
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
          setFile(null)
          form.reset({
            sourceType: 'file',
            sourceLocation: '',
            scheduleEnabled: false,
            scheduleCron: '',
            processMode: 'chunk',
            parseProfile: 'fast',
            pipelineId: '',
            ...FALLBACK_BUDGET
          })
          setNoChunk(false)
          setShowAdvanced(false)
          loadPipelines()
          getIngestionSpecSchema()
            .then(setSpecSchema)
            .catch(() => {})
          getSystemSettings()
            .then((settings) => setMaxFileSize(settings.upload.maxFileSize))
            .catch(() => {})
        }
      },
      () => [componentProps.open, form]
    )
    watchEffectWithCleanup(
      () => {
        if (isUrlSource.value) {
          setFile(null)
        }
      },
      () => [isUrlSource.value]
    )

    // schema 到达后用后端下发的默认值填充表单，默认值只有后端那一份
    watchEffectWithCleanup(
      () => {
        if (!specSchema.value) return
        for (const field of specSchema.value.budgetFields) {
          form.setValue(field.key as BudgetFieldName, String(field.defaultValue))
        }
      },
      () => [specSchema.value, form]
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
                className: 'sidebar-scroll knowledge-documents-dialog-content',
                onOpenAutoFocus: (e: Event) => e.preventDefault(),
                onCloseAutoFocus: (e: Event) => {
                  e.preventDefault()
                  requestAnimationFrame(() => (document.activeElement as HTMLElement)?.blur())
                }
              },
              {
                default: () => [
                  createVNode(DialogHeader, null, {
                    default: () => [
                      createVNode(DialogTitle, null, {
                        default: () => ['上传文档']
                      }),
                      createVNode(DialogDescription, null, {
                        default: () => ['支持本地文件或远程URL，并配置分块策略']
                      })
                    ]
                  }),
                  createVNode(Form, form, {
                    default: () => [
                      createVNode(
                        'form',
                        {
                          class: 'knowledge-documents-form',
                          novalidate: true,
                          onSubmit: form.handleSubmit(handleSubmit)
                        },
                        [
                          createVNode(
                            FormField,
                            {
                              control: form.control,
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
                                                      placeholder: '选择来源类型'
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
                          isUrlSource.value
                            ? createVNode(
                                FormField,
                                {
                                  control: form.control,
                                  name: 'sourceLocation',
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
                                                  placeholder:
                                                    'https://raw.githubusercontent.com/bytedance/deer-flow/main/docs/API.md'
                                                },
                                                field
                                              ),
                                              null
                                            )
                                          ]
                                        }),
                                        createVNode(FormDescription, null, {
                                          default: () => ['填写远程文档 URL']
                                        }),
                                        createVNode(FormMessage, null, null)
                                      ]
                                    })
                                },
                                null
                              )
                            : createVNode(FormItem, null, {
                                default: () => [
                                  createVNode(FormLabel, null, {
                                    default: () => ['本地文件']
                                  }),
                                  createVNode(FormControl, null, {
                                    default: () => [
                                      createVNode(
                                        'div',
                                        {
                                          class: cn(
                                            'knowledge-documents-stack',
                                            isDragging.value
                                              ? 'knowledge-documents-section'
                                              : 'knowledge-documents-section-2',
                                            file.value &&
                                              !isDragging.value &&
                                              'knowledge-documents-section-3'
                                          ),
                                          onClick: () => fileInputRef.value?.click(),
                                          onDragover: (e: DragEvent) => {
                                            e.preventDefault()
                                            setIsDragging(true)
                                          },
                                          onDragleave: (e: DragEvent) => {
                                            if (
                                              !(e.currentTarget as HTMLElement).contains(
                                                e.relatedTarget as Node
                                              )
                                            )
                                              setIsDragging(false)
                                          },
                                          onDrop: (e: DragEvent) => {
                                            e.preventDefault()
                                            setIsDragging(false)
                                            const dropped = e.dataTransfer?.files[0]
                                            if (dropped) setFile(dropped)
                                          }
                                        },
                                        [
                                          createVNode(
                                            'input',
                                            {
                                              ref: fileInputRef,
                                              type: 'file',
                                              class: 'knowledge-documents-input',
                                              accept:
                                                '.pdf,.md,.markdown,.doc,.docx,.txt,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.svg',
                                              onChange: (e: Event) =>
                                                setFile((e.target as HTMLInputElement).files?.[0] || null)
                                            },
                                            null
                                          ),
                                          file.value
                                            ? createVNode(Fragment, null, [
                                                createVNode(
                                                  FileUp,
                                                  {
                                                    class: 'knowledge-documents-file-up'
                                                  },
                                                  null
                                                ),
                                                createVNode(
                                                  'div',
                                                  {
                                                    class: 'knowledge-documents-section-4'
                                                  },
                                                  [file.value.name]
                                                ),
                                                createVNode(
                                                  'div',
                                                  {
                                                    class: 'knowledge-documents-section-5'
                                                  },
                                                  [formatSize(file.value.size)]
                                                ),
                                                createVNode(
                                                  Button,
                                                  {
                                                    type: 'button',
                                                    variant: 'ghost',
                                                    size: 'sm',
                                                    className:
                                                      'knowledge-documents-button-3',
                                                    onClick: (e: MouseEvent) => {
                                                      e.stopPropagation()
                                                      setFile(null)
                                                      if (fileInputRef.value) fileInputRef.value.value = ''
                                                    }
                                                  },
                                                  {
                                                    default: () => [
                                                      createVNode(
                                                        X,
                                                        {
                                                          class: 'knowledge-documents-x'
                                                        },
                                                        null
                                                      ),
                                                      '重新选择'
                                                    ]
                                                  }
                                                )
                                              ])
                                            : createVNode(Fragment, null, [
                                                createVNode(
                                                  FileUp,
                                                  {
                                                    class: 'knowledge-documents-file-up-2'
                                                  },
                                                  null
                                                ),
                                                createVNode(
                                                  'div',
                                                  {
                                                    class: 'knowledge-documents-section-6'
                                                  },
                                                  [createTextVNode('拖拽文件到此处，或点击选择')]
                                                ),
                                                createVNode(
                                                  'div',
                                                  {
                                                    class: 'knowledge-documents-section-5'
                                                  },
                                                  [
                                                    createTextVNode(
                                                      '支持 PDF、Markdown、Word、Excel、TXT、图片(PNG/JPG)等格式'
                                                    )
                                                  ]
                                                )
                                              ])
                                        ]
                                      )
                                    ]
                                  })
                                ]
                              }),
                          isUrlSource.value
                            ? createVNode(
                                'div',
                                {
                                  class: 'knowledge-documents-stack-2'
                                },
                                [
                                  createVNode(
                                    FormField,
                                    {
                                      control: form.control,
                                      name: 'scheduleEnabled',
                                      render: ({ field }: { field: any }) =>
                                        createVNode(
                                          FormItem,
                                          {
                                            className: 'knowledge-documents-form-item'
                                          },
                                          {
                                            default: () => [
                                              createVNode('div', null, [
                                                createVNode(FormLabel, null, {
                                                  default: () => ['开启定时拉取']
                                                }),
                                                createVNode(FormDescription, null, {
                                                  default: () => ['开启后按频率自动更新文档']
                                                })
                                              ]),
                                              createVNode(FormControl, null, {
                                                default: () => [
                                                  createVNode(
                                                    Checkbox,
                                                    {
                                                      modelValue: field.value,
                                                      'onUpdate:modelValue': (
                                                        value: boolean | 'indeterminate'
                                                      ) => field.onChange(Boolean(value))
                                                    },
                                                    null
                                                  )
                                                ]
                                              })
                                            ]
                                          }
                                        )
                                    },
                                    null
                                  ),
                                  scheduleEnabled.value
                                    ? createVNode(
                                        FormField,
                                        {
                                          control: form.control,
                                          name: 'scheduleCron',
                                          render: ({ field }: { field: any }) =>
                                            createVNode(FormItem, null, {
                                              default: () => [
                                                createVNode(FormLabel, null, {
                                                  default: () => ['拉取频率']
                                                }),
                                                createVNode(FormControl, null, {
                                                  default: () => [
                                                    createVNode(
                                                      Input,
                                                      mergeProps(
                                                        {
                                                          placeholder: '例如：0 0 0 * * ?'
                                                        },
                                                        field
                                                      ),
                                                      null
                                                    )
                                                  ]
                                                }),
                                                createVNode(FormDescription, null, {
                                                  default: () => ['支持 cron 表达式，例如每天凌晨']
                                                }),
                                                createVNode(FormMessage, null, null)
                                              ]
                                            })
                                        },
                                        null
                                      )
                                    : null
                                ]
                              )
                            : null,
                          createVNode(
                            'div',
                            {
                              class: 'knowledge-documents-stack-2'
                            },
                            [
                              createVNode(
                                FormField,
                                {
                                  control: form.control,
                                  name: 'processMode',
                                  render: ({ field }: { field: any }) =>
                                    createVNode(FormItem, null, {
                                      default: () => [
                                        createVNode(FormLabel, null, {
                                          default: () => ['处理模式']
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
                                                          placeholder: '选择处理模式'
                                                        },
                                                        null
                                                      )
                                                    ]
                                                  })
                                                ]
                                              }),
                                              createVNode(SelectContent, null, {
                                                default: () => [
                                                  PROCESS_MODE_OPTIONS.map((option) =>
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
                              isPipelineMode.value
                                ? createVNode(
                                    FormField,
                                    {
                                      control: form.control,
                                      name: 'pipelineId',
                                      render: ({ field }: { field: any }) =>
                                        createVNode(FormItem, null, {
                                          default: () => [
                                            createVNode(
                                              FormLabel,
                                              {
                                                className: 'knowledge-documents-form-label'
                                              },
                                              {
                                                default: () => ['选择通道']
                                              }
                                            ),
                                            createVNode(
                                              Select,
                                              {
                                                modelValue: field.value,
                                                'onUpdate:modelValue': field.onChange,
                                                disabled: loadingPipelines.value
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
                                                              placeholder: loadingPipelines.value
                                                                ? '加载中...'
                                                                : '请选择'
                                                            },
                                                            null
                                                          )
                                                        ]
                                                      })
                                                    ]
                                                  }),
                                                  createVNode(SelectContent, null, {
                                                    default: () => [
                                                      pipelines.value.length > 0
                                                        ? pipelines.value.map((pipeline) =>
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
                                                        : createVNode(
                                                            'div',
                                                            {
                                                              class:
                                                                'knowledge-documents-section-7'
                                                            },
                                                            [createTextVNode('暂无数据通道')]
                                                          )
                                                    ]
                                                  })
                                                ]
                                              }
                                            ),
                                            createVNode(FormDescription, null, {
                                              default: () => [
                                                '通过ETL处理提升文件数据质量，增强向量搜索效果'
                                              ]
                                            }),
                                            createVNode(FormMessage, null, null)
                                          ]
                                        })
                                    },
                                    null
                                  )
                                : null,
                              isChunkMode.value
                                ? createVNode(
                                    'div',
                                    {
                                      class: 'knowledge-documents-stack-3'
                                    },
                                    [
                                      createVNode(
                                        'p',
                                        {
                                          class: 'knowledge-documents-text-2'
                                        },
                                        [
                                          createTextVNode(
                                            '切法由文档结构决定：标题、表格、代码、列表各按自身边界切分，每块自动带上所属章节'
                                          )
                                        ]
                                      ),
                                      showParseProfile.value
                                        ? createVNode(
                                            FormField,
                                            {
                                              control: form.control,
                                              name: 'parseProfile',
                                              render: ({ field }: { field: any }) =>
                                                createVNode(FormItem, null, {
                                                  default: () => [
                                                    createVNode(
                                                      FormLabel,
                                                      {
                                                        className:
                                                          'knowledge-documents-form-label'
                                                      },
                                                      {
                                                        default: () => [specSchema.value?.parseProfileLabel]
                                                      }
                                                    ),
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
                                                                  createVNode(SelectValue, null, null)
                                                                ]
                                                              })
                                                            ]
                                                          }),
                                                          createVNode(SelectContent, null, {
                                                            default: () => [
                                                              (specSchema.value?.parseProfiles ?? []).map(
                                                                (option) =>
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
                                                    createVNode(FormDescription, null, {
                                                      default: () => [
                                                        specSchema.value?.parseProfiles.find(
                                                          (o) => o.value === parseProfile.value
                                                        )?.hint ?? ''
                                                      ]
                                                    }),
                                                    createVNode(FormMessage, null, null)
                                                  ]
                                                })
                                            },
                                            null
                                          )
                                        : null,
                                      createVNode(
                                        'div',
                                        {
                                          class: 'knowledge-documents-row-2'
                                        },
                                        [
                                          createVNode(
                                            'button',
                                            {
                                              type: 'button',
                                              role: 'switch',
                                              'aria-checked': noChunk.value,
                                              onClick: handleNoChunkToggle,
                                              class: cn(
                                                'knowledge-documents-button-4',
                                                noChunk.value ? 'knowledge-documents-button-5' : 'knowledge-documents-button-6'
                                              )
                                            },
                                            [
                                              createVNode(
                                                'span',
                                                {
                                                  class: cn(
                                                    'knowledge-documents-marker',
                                                    noChunk.value ? 'knowledge-documents-marker-2' : 'knowledge-documents-marker-3'
                                                  )
                                                },
                                                null
                                              )
                                            ]
                                          ),
                                          createVNode('div', null, [
                                            createVNode(
                                              'div',
                                              {
                                                class: 'knowledge-documents-section-8'
                                              },
                                              [createTextVNode('整篇不分块')]
                                            ),
                                            createVNode(
                                              'div',
                                              {
                                                class: 'knowledge-documents-section-5'
                                              },
                                              [createTextVNode('开启后整个文档作为一个块入库')]
                                            )
                                          ])
                                        ]
                                      ),
                                      createVNode('div', null, [
                                        createVNode(
                                          AdvancedToggle,
                                          {
                                            open: showAdvanced.value,
                                            onToggle: () => setShowAdvanced((v) => !v)
                                          },
                                          null
                                        ),
                                        showAdvanced.value
                                          ? createVNode(
                                              'div',
                                              {
                                                class: cn(
                                                  'knowledge-documents-grid',
                                                  budgetGridCols(budgetFields.value.length)
                                                )
                                              },
                                              [
                                                budgetFields.value.map((budgetField) =>
                                                  createVNode(
                                                    FormField,
                                                    {
                                                      key: budgetField.key,
                                                      control: form.control,
                                                      name: budgetField.key as BudgetFieldName,
                                                      render: ({ field }: { field: any }) =>
                                                        createVNode(FormItem, null, {
                                                          default: () => [
                                                            createVNode(
                                                              BudgetLabelRow,
                                                              {
                                                                field: budgetField
                                                              },
                                                              {
                                                                default: () => [
                                                                  createVNode(
                                                                    FormLabel,
                                                                    {
                                                                      className:
                                                                        'knowledge-documents-form-label'
                                                                    },
                                                                    {
                                                                      default: () => [budgetField.label]
                                                                    }
                                                                  )
                                                                ]
                                                              }
                                                            ),
                                                            createVNode(FormControl, null, {
                                                              default: () => [
                                                                createVNode(
                                                                  Input,
                                                                  mergeProps(
                                                                    {
                                                                      type: 'number',
                                                                      min: budgetField.min,
                                                                      max: budgetField.max
                                                                    },
                                                                    field,
                                                                    {
                                                                      disabled: noChunk.value
                                                                    }
                                                                  ),
                                                                  null
                                                                )
                                                              ]
                                                            }),
                                                            createVNode(
                                                              FormDescription,
                                                              {
                                                                className: 'knowledge-documents-form-description'
                                                              },
                                                              {
                                                                default: () => [budgetField.hint]
                                                              }
                                                            ),
                                                            createVNode(FormMessage, null, null)
                                                          ]
                                                        })
                                                    },
                                                    null
                                                  )
                                                )
                                              ]
                                            )
                                          : null
                                      ])
                                    ]
                                  )
                                : null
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
                                  type: 'submit',
                                  disabled: saving.value
                                },
                                {
                                  default: () => [saving.value ? '上传中...' : '上传']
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
    name: 'UploadDialog',
    inheritAttrs: false,
    props: ['open', 'onOpenChange', 'onSubmit']
  }
)
const route = useRoute()
const kbId = computed(() => route.params.kbId as string | undefined)
const router = useRouter()
const kb = shallowRef<KnowledgeBase | null>(null),
  setKb = refSetter(kb)
const pageData = shallowRef<PageResult<KnowledgeDocument> | null>(null),
  setPageData = refSetter(pageData)
// 页码随历史记录保存，从分块页返回时恢复当时的列表页。
const pageState = computed<{
  page?: number
}>(() => {
  if (router.currentRoute.value.path !== route.path) return {}
  return window.history.state?.ragentRouteState ?? {}
})
const current = computed(() => Math.max(1, Number(pageState.value.page) || 1))
const setCurrent = (next: number | ((prev: number) => number)) => {
  const page = typeof next === 'function' ? next(current.value) : next
  if (page === current.value) return
  void router.replace({
    path: route.path,
    force: true,
    state: {
      ragentRouteState: {
        ...pageState.value,
        page
      }
    }
  })
}
const loading = shallowRef(false),
  setLoading = refSetter(loading)
const statusFilter = shallowRef<string | undefined>(undefined),
  setStatusFilter = refSetter(statusFilter)
const keyword = shallowRef(''),
  setKeyword = refSetter(keyword)
const searchInput = shallowRef(''),
  setSearchInput = refSetter(searchInput)
const uploadOpen = shallowRef(false),
  setUploadOpen = refSetter(uploadOpen)
const deleteTarget = shallowRef<KnowledgeDocument | null>(null),
  setDeleteTarget = refSetter(deleteTarget)
const chunkTarget = shallowRef<KnowledgeDocument | null>(null),
  setChunkTarget = refSetter(chunkTarget)
const detailTarget = shallowRef<KnowledgeDocument | null>(null),
  setDetailTarget = refSetter(detailTarget)
const detailName = shallowRef(''),
  setDetailName = refSetter(detailName)
const detailSaving = shallowRef(false),
  setDetailSaving = refSetter(detailSaving)
const detailProcessMode = shallowRef('chunk'),
  setDetailProcessMode = refSetter(detailProcessMode)
const detailParseProfile = shallowRef('fast'),
  setDetailParseProfile = refSetter(detailParseProfile)
const detailPipelineId = shallowRef(''),
  setDetailPipelineId = refSetter(detailPipelineId)
const specSchema = shallowRef<IngestionSpecSchema | null>(null),
  setSpecSchema = refSetter(specSchema)
const detailPipelines = shallowRef<IngestionPipeline[]>([]),
  setDetailPipelines = refSetter(detailPipelines)
const detailConfigValues = shallowRef<Record<string, string>>({}),
  setDetailConfigValues = refSetter(detailConfigValues)
const detailNoChunk = shallowRef(false),
  setDetailNoChunk = refSetter(detailNoChunk)
const detailShowAdvanced = shallowRef(false),
  setDetailShowAdvanced = refSetter(detailShowAdvanced)
const detailSourceLocation = shallowRef(''),
  setDetailSourceLocation = refSetter(detailSourceLocation)
const detailScheduleEnabled = shallowRef(false),
  setDetailScheduleEnabled = refSetter(detailScheduleEnabled)
const detailScheduleCron = shallowRef(''),
  setDetailScheduleCron = refSetter(detailScheduleCron)
const logTarget = shallowRef<KnowledgeDocument | null>(null),
  setLogTarget = refSetter(logTarget)
const logData = shallowRef<PageResult<KnowledgeDocumentChunkLog> | null>(null),
  setLogData = refSetter(logData)
const logLoading = shallowRef(false),
  setLogLoading = refSetter(logLoading)
const previewTarget = shallowRef<KnowledgeDocument | null>(null),
  setPreviewTarget = refSetter(previewTarget)
const documents = computed(() => pageData.value?.records || [])
const pipelineMap = shallowRef<Map<string, string>>(new Map()),
  setPipelineMap = refSetter(pipelineMap)
const selectedIds = shallowRef<Set<string>>(new Set()),
  setSelectedIds = refSetter(selectedIds)
const batchOperating = shallowRef(false),
  setBatchOperating = refSetter(batchOperating)
const batchDeleteOpen = shallowRef(false),
  setBatchDeleteOpen = refSetter(batchDeleteOpen)
const toggleSelect = (id: string) => {
  setSelectedIds((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
}
const toggleSelectAll = () => {
  if (documents.value.length === 0) return
  if (selectedIds.value.size === documents.value.length) {
    setSelectedIds(new Set())
  } else {
    setSelectedIds(new Set(documents.value.map((d) => String(d.id))))
  }
}
const handleBatchChunk = async () => {
  if (selectedIds.value.size === 0) return
  setBatchOperating(true)
  let done = 0
  try {
    for (const id of selectedIds.value) {
      await startDocumentChunk(id)
      done++
    }
    toast.success(`已触发 ${done} 个文档分块`)
    setSelectedIds(new Set())
    await loadDocuments(current.value, statusFilter.value, keyword.value)
  } catch (error) {
    toast.error(getErrorMessage(error, `已处理 ${done}/${selectedIds.value.size}，操作中断`))
  } finally {
    setBatchOperating(false)
  }
}
const handleBatchDelete = async () => {
  if (selectedIds.value.size === 0) return
  setBatchOperating(true)
  let done = 0
  try {
    for (const id of selectedIds.value) {
      await deleteDocument(id)
      done++
    }
    toast.success(`已删除 ${done} 个文档`)
    setSelectedIds(new Set())
    await reloadFirstPage()
  } catch (error) {
    toast.error(getErrorMessage(error, `已处理 ${done}/${selectedIds.value.size}，操作中断`))
  } finally {
    setBatchOperating(false)
  }
}
const loadKnowledgeBase = async () => {
  if (!kbId.value) return
  try {
    const data = await getKnowledgeBase(kbId.value)
    setKb(data)
  } catch (error) {
    toast.error(getErrorMessage(error, '加载知识库失败'))
    console.error(error)
  }
}
let documentsRequest = 0
const loadDocuments = async (
  page = current.value,
  status = statusFilter.value,
  keywordValue = keyword.value
) => {
  const id = kbId.value
  if (!id) return
  const request = ++documentsRequest
  setLoading(true)
  try {
    const data = await getDocumentsPage(id, {
      current: page,
      size: PAGE_SIZE,
      status,
      keyword: keywordValue || undefined
    })
    if (request === documentsRequest) setPageData(data)
  } catch (error) {
    if (request !== documentsRequest) return
    toast.error(getErrorMessage(error, '加载文档失败'))
    console.error(error)
  } finally {
    if (request === documentsRequest) setLoading(false)
  }
}
const reloadFirstPage = async () => {
  if (current.value !== 1) {
    setCurrent(1)
    return
  }
  await loadDocuments()
}
const handleSearch = () => {
  setCurrent(1)
  setKeyword(searchInput.value.trim())
}
const handleRefresh = () => {
  loadDocuments(current.value, statusFilter.value, keyword.value)
}
const handleDelete = async () => {
  if (!deleteTarget.value) return
  try {
    await deleteDocument(String(deleteTarget.value.id))
    toast.success('删除成功')
    setDeleteTarget(null)
    await reloadFirstPage()
  } catch (error) {
    toast.error(getErrorMessage(error, '删除失败'))
    console.error(error)
  }
}
const handleChunk = async () => {
  if (!chunkTarget.value) return
  try {
    await startDocumentChunk(String(chunkTarget.value.id))
    toast.success('已开始分块')
    setChunkTarget(null)
    await loadDocuments(current.value, statusFilter.value, keyword.value)
  } catch (error) {
    toast.error(getErrorMessage(error, '分块失败'))
    console.error(error)
  }
}
const handleToggleEnabled = async (doc: KnowledgeDocument) => {
  const enabled = Boolean(doc.enabled)
  try {
    await enableDocument(String(doc.id), !enabled)
    toast.success(!enabled ? '已启用' : '已禁用')
    await loadDocuments(current.value, statusFilter.value, keyword.value)
  } catch (error) {
    toast.error(getErrorMessage(error, '操作失败'))
    console.error(error)
  }
}
const handleDetailSave = async () => {
  if (!detailTarget.value) return
  const nextName = detailName.value.trim()
  if (!nextName) {
    toast.error('文档名称不能为空')
    return
  }
  if (detailProcessMode.value === 'chunk' && !detailNoChunk.value) {
    for (const field of specSchema.value?.budgetFields ?? []) {
      const value = Number(detailConfigValues.value[field.key] ?? field.defaultValue)
      if (!Number.isFinite(value) || value < field.min || value > field.max) {
        toast.error(`${field.label}需落在 ${field.min} ~ ${field.max}`)
        return
      }
    }
    const budgetMaxChars = Number(detailConfigValues.value['maxChars'])
    const budgetOverlap = Number(detailConfigValues.value['overlapChars'])
    if (
      Number.isFinite(budgetMaxChars) &&
      Number.isFinite(budgetOverlap) &&
      budgetMaxChars > 0 &&
      budgetOverlap >= budgetMaxChars
    ) {
      toast.error('块重叠必须小于块大小')
      return
    }
  }
  setDetailSaving(true)
  try {
    const data: Parameters<typeof updateDocument>[1] = {
      docName: nextName,
      processMode: detailProcessMode.value
    }
    if (detailProcessMode.value === 'chunk') {
      // 档位对该格式没区别时一律提交 fast：不把"声明过复杂表格"这件从未发生的事写进库，
      // 顺带把历史遗留的假值洗掉
      const profile = hasParseProfileChoice(specSchema.value, docExtOf(detailTarget.value))
        ? detailParseProfile.value
        : 'fast'
      data.ingestionSpec = buildIngestionSpec(
        profile,
        detailConfigValues.value,
        specSchema.value,
        detailNoChunk.value
      )
    } else {
      data.pipelineId = detailPipelineId.value
    }
    // 添加定时调度相关字段（仅 URL 类型）
    if (detailTarget.value.sourceType?.toLowerCase() === 'url') {
      if (detailSourceLocation.value.trim()) {
        data.sourceLocation = detailSourceLocation.value.trim()
      }
      data.scheduleEnabled = detailScheduleEnabled.value ? 1 : 0
      if (detailScheduleCron.value.trim()) {
        data.scheduleCron = detailScheduleCron.value.trim()
      }
    }
    await updateDocument(String(detailTarget.value.id), data)
    toast.success('更新成功')
    await loadDocuments(current.value, statusFilter.value, keyword.value)
    setDetailTarget(null)
  } catch (error) {
    toast.error(getErrorMessage(error, '更新失败'))
    console.error(error)
  } finally {
    setDetailSaving(false)
  }
}
const loadChunkLogs = async (docId: string) => {
  setLogLoading(true)
  try {
    const data = await getChunkLogsPage(docId, 1, 1)
    setLogData(data)
  } catch (error) {
    toast.error(getErrorMessage(error, '加载分块日志失败'))
    console.error(error)
  } finally {
    setLogLoading(false)
  }
}
const handleOpenChunkLogs = (doc: KnowledgeDocument) => {
  setLogTarget(doc)
  loadChunkLogs(String(doc.id))
}
const handlePreview = (doc: KnowledgeDocument) => {
  setPreviewTarget(doc)
}
const handleDownload = async (doc: KnowledgeDocument) => {
  try {
    const buffer = await fetchDocumentFile(String(doc.id))
    const blob = new Blob([buffer])
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    // docName 通常已含扩展名，仅在完全没有后缀时才按 fileType 补全
    const name = doc.docName || `document-${doc.id}`
    const hasExt = /\.[^./\\]+$/.test(name)
    anchor.download = !hasExt && doc.fileType ? `${name}.${doc.fileType.toLowerCase()}` : name
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  } catch (error) {
    toast.error(getErrorMessage(error, '下载失败'))
  }
}
const formatDuration = (ms?: number | null) => {
  if (!ms && ms !== 0) return '-'
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(2)}s`
}
const formatLogStatus = (status?: string) => {
  if (status === 'success') return '成功'
  if (status === 'failed') return '失败'
  if (status === 'running') return '进行中'
  return status || '-'
}
const detailSourceType = computed(() => detailTarget.value?.sourceType?.toLowerCase())
const detailIsUrlSource = computed(() => detailSourceType.value === 'url')
const detailNameLabel = computed(() => (detailIsUrlSource.value ? '文档名称' : '本地文件'))
// 格式判定与上传弹窗同一套依据，免得出现"上传时能选、回来编辑却没这一项"
const detailFileType = computed(() => docExtOf(detailTarget.value))
// 表格类：预算面板额外显示"每块行数"
const isDetailTable = computed(() => isTableExt(detailFileType.value))

// 预算字段：表格类才需要"每块行数"
const detailBudgetFields = computed(() =>
  (specSchema.value?.budgetFields ?? []).filter(
    (field) => field.key !== 'rowsPerChunk' || isDetailTable.value
  )
)

// 档位选项：只对两档确实命中不同解析器的格式展示
const showDetailParseProfile = computed(() => hasParseProfileChoice(specSchema.value, detailFileType.value))

// 开关只切自己：预算值原地留着，开启期间那几个输入框是禁用的，
// 不需要"存一份原值再还原"那套腾挪
const handleDetailNoChunkToggle = () => setDetailNoChunk((prev) => !prev)
const handleDetailBudgetChange = (key: string, value: string) => {
  setDetailConfigValues((v) => ({
    ...v,
    [key]: value
  }))
}
mountEffect(() => {
  getIngestionPipelines(1, 200)
    .then((r) => {
      const map = new Map<string, string>()
      ;(r.records || []).forEach((p) => map.set(String(p.id), p.name))
      setPipelineMap(map)
    })
    .catch(() => {})
  // schema 是静态的，且列表与编辑弹窗都要用它判定档位是否适用，挂载拉一次即可
  getIngestionSpecSchema()
    .then(setSpecSchema)
    .catch(() => {})
})
watchEffectWithCleanup(
  () => {
    loadKnowledgeBase()
  },
  () => [kbId.value]
)
watchEffectWithCleanup(
  () => {
    loadDocuments()
  },
  () => [kbId.value, current.value, statusFilter.value, keyword.value]
)
watchEffectWithCleanup(
  () => {
    if (detailTarget.value) {
      setDetailName(detailTarget.value.docName || '')
      const mode = (detailTarget.value.processMode || 'chunk').toLowerCase()
      setDetailProcessMode(mode)
      setDetailParseProfile(
        (readSpecValue(detailTarget.value.ingestionSpec, 'parseProfile') || 'fast').toLowerCase()
      )
      setDetailPipelineId(detailTarget.value.pipelineId ? String(detailTarget.value.pipelineId) : '')
      setDetailSourceLocation(detailTarget.value.sourceLocation || '')
      setDetailScheduleEnabled(Boolean(detailTarget.value.scheduleEnabled))
      setDetailScheduleCron(detailTarget.value.scheduleCron || '')

      // 从文档的摄取配置 JSON 解析预算值
      const config = flattenBudget(detailTarget.value.ingestionSpec)
      const values: Record<string, string> = {}
      for (const [k, v] of Object.entries(config)) {
        values[k] = String(v)
      }

      // 整篇不分块只是个开关：哨兵留在线路上，输入框回落默认值，
      // 不把 -1 摆到用户眼前，取消开关时也就有个能用的起点
      const isWholeDocument = values['maxChars'] === String(noChunkValueOf(specSchema.value))
      setDetailNoChunk(isWholeDocument)
      if (isWholeDocument) {
        for (const field of specSchema.value?.budgetFields ?? []) {
          values[field.key] = String(field.defaultValue)
        }
      }
      setDetailConfigValues(values)

      // 这篇动过预算就自动展开：折叠是为了少打扰，不是为了藏住已经生效的设置
      setDetailShowAdvanced(
        (specSchema.value?.budgetFields ?? []).some(
          (field) => values[field.key] !== undefined && values[field.key] !== String(field.defaultValue)
        )
      )

      // 加载管道列表（配置 schema 已在挂载时拉过）
      getIngestionPipelines(1, 100)
        .then((r) => setDetailPipelines(r.records || []))
        .catch(() => {})
    } else {
      setDetailName('')
      setDetailProcessMode('chunk')
      setDetailParseProfile('fast')
      setDetailPipelineId('')
      setDetailConfigValues({})
      setDetailPipelines([])
      setDetailSourceLocation('')
      setDetailScheduleEnabled(false)
      setDetailScheduleCron('')
      setDetailNoChunk(false)
      setDetailShowAdvanced(false)
    }
  },
  () => [detailTarget.value, specSchema.value]
)
</script>

<template>
  <div class="admin-page">
    <div class="admin-page-header">
      <div>
        <h1 class="admin-page-title">文档管理</h1>
        <p class="admin-page-subtitle">{{ kb ? `${kb.name}（${kb.collectionName}）` : kbId }}</p>
      </div>
      <div class="admin-page-actions">
        <Button variant="outline" @click="() => void router.push({ name: 'KnowledgeBases' })"
          >返回知识库</Button
        >
        <Button className="admin-primary-gradient" @click="() => setUploadOpen(true)">
          <FileUp class="knowledge-documents-file-up-3" />
          上传文档
        </Button>
      </div>
    </div>
    <Card>
      <CardHeader>
        <div class="knowledge-documents-stack-4">
          <div>
            <CardTitle>文档列表</CardTitle>
            <CardDescription>支持筛选与分块管理</CardDescription>
          </div>
          <div class="knowledge-documents-row-3">
            <Input
              :value="searchInput"
              :onInput="(event: Event) => setSearchInput((event.target as HTMLInputElement).value)"
              placeholder="搜索文档名称"
              className="knowledge-documents-input-2"
            />
            <Button variant="outline" @click="handleSearch">搜索</Button>
            <Select
              :modelValue="statusFilter || 'all'"
              :onUpdate:modelValue="
                (value: string) => {
                  setCurrent(1)
                  setStatusFilter(value === 'all' ? undefined : value)
                }
              "
            >
              <SelectTrigger className="knowledge-documents-select-trigger">
                <SelectValue placeholder="状态" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                <SelectItem v-for="option in STATUS_OPTIONS" :key="option.value" :value="option.value">{{
                  option.label
                }}</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" @click="handleRefresh">
              <RefreshCw class="knowledge-documents-file-up-3" />
              刷新
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <template v-if="loading">
          <div class="knowledge-documents-section-9">加载中...</div>
        </template>
        <template v-else>
          <template v-if="documents.length === 0">
            <div class="knowledge-documents-section-9">暂无文档</div>
          </template>
          <template v-else>
            <Table className="knowledge-documents-table">
              <TableHeader>
                <TableRow>
                  <TableHead className="knowledge-documents-table-head">
                    <Checkbox
                      :modelValue="documents.length > 0 && selectedIds.size === documents.length"
                      @update:modelValue="toggleSelectAll"
                    />
                  </TableHead>
                  <TableHead className="knowledge-documents-table-head-2">文档</TableHead>
                  <TableHead className="knowledge-documents-table-head-3">状态</TableHead>
                  <TableHead className="knowledge-documents-table-head-4">启用</TableHead>
                  <TableHead className="knowledge-documents-table-head-5">分块数</TableHead>
                  <TableHead className="knowledge-documents-table-head-6">处理模式</TableHead>
                  <TableHead className="knowledge-documents-table-head-7">更新时间</TableHead>
                  <TableHead className="knowledge-documents-table-head-8">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="doc in documents" :key="doc.id">
                  <TableCell>
                    <Checkbox
                      :modelValue="selectedIds.has(String(doc.id))"
                      @update:modelValue="() => toggleSelect(String(doc.id))"
                    />
                  </TableCell>
                  <TableCell>
                    <div class="knowledge-documents-row-4">
                      <component
                        :is="getFileTypeIcon(doc.fileType, doc.sourceType).icon"
                        class="knowledge-documents-component"
                        :class="getFileTypeIcon(doc.fileType, doc.sourceType).color"
                      />
                      <div class="knowledge-documents-section-10">
                        <div class="knowledge-documents-row-5">
                          <button
                            type="button"
                            class="knowledge-documents-button-7"
                            :title="doc.docName || ''"
                            @click="
                              () =>
                                void router.push({
                                  name: 'KnowledgeChunks',
                                  params: { kbId: kbId, docId: doc.id }
                                })
                            "
                            >{{ doc.docName || '-' }}</button
                          >
                          <template v-if="doc.chunksEdited">
                            <span
                              class="knowledge-documents-label-5"
                              title="该文档存在被手工编辑过的分块，重新分块会丢失"
                              >已编辑</span
                            >
                          </template>
                        </div>
                        <div class="knowledge-documents-section-11">{{
                          [
                            doc.fileType,
                            doc.fileSize ? formatSize(doc.fileSize) : null,
                            doc.sourceType ? formatSourceLabel(doc.sourceType) : null
                          ]
                            .filter(Boolean)
                            .join(' · ')
                        }}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div class="knowledge-documents-row-6">
                      <span :class="cn('knowledge-documents-marker-4', statusDotClass(doc.status))"></span>
                      <span>{{ doc.status || '-' }}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      role="switch"
                      :aria-checked="Boolean(doc.enabled)"
                      :aria-label="doc.enabled ? '已启用，点击禁用' : '已禁用，点击启用'"
                      :class="cn(
                        'knowledge-documents-button-4',
                        doc.enabled ? 'knowledge-documents-button-5' : 'knowledge-documents-button-6'
                      )"
                      @click="handleToggleEnabled(doc)"
                    >
                      <span :class="cn(
                        'knowledge-documents-marker',
                        doc.enabled ? 'knowledge-documents-marker-2' : 'knowledge-documents-marker-3'
                      )" />
                    </button>
                  </TableCell>
                  <TableCell>
                    <template v-if="doc.chunkCount != null && doc.chunkCount > 0">
                      <span class="knowledge-documents-marker-5">{{ doc.chunkCount }}</span>
                    </template>
                    <template v-else>
                      <span class="knowledge-documents-label-6">-</span>
                    </template>
                  </TableCell>
                  <TableCell>
                    <ProcessModeCell :doc="doc" :pipelineMap="pipelineMap" :specSchema="specSchema" />
                  </TableCell>
                  <TableCell>
                    <RelativeTime :value="doc.updateTime" :updatedBy="doc.updatedBy" />
                  </TableCell>
                  <TableCell>
                    <div class="knowledge-documents-row-7">
                      <template v-if="isPreviewableType(doc.fileType)">
                        <Button size="sm" variant="outline" @click="() => handlePreview(doc)">
                          <Eye class="knowledge-documents-eye" />
                          预览
                        </Button>
                      </template>
                      <Button
                        size="sm"
                        variant="outline"
                        @click="
                          async () => {
                            try {
                              const detail = await getDocument(String(doc.id))
                              setDetailTarget(detail)
                            } catch (error) {
                              toast.error(getErrorMessage(error, '加载文档详情失败'))
                            }
                          }
                        "
                      >
                        <Pencil class="knowledge-documents-eye" />
                        编辑
                      </Button>
                      <Button size="sm" variant="outline" @click="() => setChunkTarget(doc)">
                        <PlayCircle class="knowledge-documents-eye" />
                        分块
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger :asChild="true">
                          <Button size="icon" variant="ghost" className="knowledge-documents-button-8" title="更多">
                            <MoreHorizontal class="knowledge-documents-info" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem @click="() => handleDownload(doc)">
                            <Download class="knowledge-documents-file-up-3" />
                            下载文件
                          </DropdownMenuItem>
                          <DropdownMenuItem @click="() => handleOpenChunkLogs(doc)">
                            <FileBarChart class="knowledge-documents-file-up-3" />
                            分块详情
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="knowledge-documents-dropdown-menu-item"
                            @click="() => setDeleteTarget(doc)"
                          >
                            <Trash2 class="knowledge-documents-file-up-3" />
                            删除
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </template>
        </template>
        <template v-if="pageData">
          <div class="knowledge-documents-row-8">
            <span>{{ '共 ' }}{{ pageData.total }}{{ ' 条' }}</span>
            <div class="knowledge-documents-row-7">
              <Button
                variant="outline"
                size="sm"
                @click="() => setCurrent((prev) => Math.max(1, prev - 1))"
                :disabled="pageData.current <= 1"
                >上一页</Button
              >
              <span>{{ pageData.current }}{{ ' / ' }}{{ pageData.pages }}</span>
              <Button
                variant="outline"
                size="sm"
                @click="() => setCurrent((prev) => Math.min(pageData?.pages || 1, prev + 1))"
                :disabled="pageData.current >= pageData.pages"
                >下一页</Button
              >
            </div>
          </div>
        </template>
      </CardContent>
    </Card>
    <UploadDialog
      :open="uploadOpen"
      @openChange="setUploadOpen"
      :onSubmit="
        async (payload: KnowledgeDocumentUploadPayload) => {
          if (!kbId) return
          await uploadDocument(kbId, payload)
          toast.success('上传成功')
          setUploadOpen(false)
          await reloadFirstPage()
        }
      "
    />
    <AlertDialog
      :open="Boolean(deleteTarget)"
      :onUpdate:open="(open: boolean) => (!open ? setDeleteTarget(null) : null)"
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>确认删除文档？</AlertDialogTitle>
          <AlertDialogDescription
            >文档 [{{ deleteTarget?.docName }}] 将被删除，且向量数据会清理。</AlertDialogDescription
          >
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction @click="handleDelete" className="knowledge-documents-alert-dialog-action"
            >删除</AlertDialogAction
          >
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <AlertDialog
      :open="batchDeleteOpen"
      :onUpdate:open="(open: boolean) => (!open ? setBatchDeleteOpen(false) : null)"
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>确认批量删除？</AlertDialogTitle>
          <AlertDialogDescription
            >将删除选中的{{ selectedIds.size }}个文档，且向量数据会清理。</AlertDialogDescription
          >
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            @click="
              async () => {
                setBatchDeleteOpen(false)
                await handleBatchDelete()
              }
            "
            className="knowledge-documents-alert-dialog-action"
            >删除{{ selectedIds.size }}个文档</AlertDialogAction
          >
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <AlertDialog
      :open="Boolean(chunkTarget)"
      :onUpdate:open="(open: boolean) => (!open ? setChunkTarget(null) : null)"
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{{ chunkTarget?.chunkCount ? '重新分块？' : '开始分块？' }}</AlertDialogTitle>
          <AlertDialogDescription :asChild="true">
            <div class="knowledge-documents-stack-5">
              <template v-if="chunkTarget?.chunkCount">
                <div
                  >文档 [{{ chunkTarget?.docName }}{{ '] 已有 ' }}{{ chunkTarget.chunkCount
                  }}{{ ' 个分块记录。' }}</div
                >
                <div class="knowledge-documents-section-12">重新分块会清空原有 Chunk 记录及向量数据。</div>
                <template v-if="chunkTarget?.chunksEdited">
                  <div class="knowledge-documents-section-13">
                    <span class="knowledge-documents-label-7">注意：</span>
                    该文档存在被手工编辑过的分块，重新分块会从源文件重新生成，
                    <span class="knowledge-documents-label-7">所有手动修改将丢失且无法恢复</span>
                    。
                  </div>
                </template>
              </template>
              <template v-else>
                <div>文档 [{{ chunkTarget?.docName }}] 将开始分块并写入向量库。</div>
              </template>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            @click="handleChunk"
            :className="
              chunkTarget?.chunksEdited
                ? 'knowledge-documents-alert-dialog-action-2'
                : undefined
            "
            >{{ chunkTarget?.chunkCount ? '确认' : '开始' }}</AlertDialogAction
          >
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <Dialog
      :open="Boolean(detailTarget)"
      :onUpdate:open="(open: boolean) => (!open ? setDetailTarget(null) : null)"
    >
      <DialogContent
        className="sidebar-scroll knowledge-documents-dialog-content"
        :onOpenAutoFocus="(e: Event) => e.preventDefault()"
        @close-auto-focus="clearFocusOnDialogClose"
      >
        <DialogHeader>
          <DialogTitle>编辑文档</DialogTitle>
          <DialogDescription>修改文档配置，保存后需重新分块才会生效</DialogDescription>
        </DialogHeader>
        <template v-if="detailTarget">
          <div class="knowledge-documents-form">
            <div>
              <div class="knowledge-documents-section-14">来源类型</div>
              <div
                class="knowledge-documents-section-15"
                >{{ formatSourceLabel(detailTarget.sourceType) }}</div
              >
            </div>
            <div>
              <div class="knowledge-documents-section-14">{{ detailNameLabel }}</div>
              <Input
                :value="detailName"
                :onInput="(event: Event) => setDetailName((event.target as HTMLInputElement).value)"
              />
            </div>
            <template v-if="detailIsUrlSource">
              <div>
                <div class="knowledge-documents-section-14">来源地址</div>
                <Input
                  :value="detailSourceLocation"
                  :onInput="(e: Event) => setDetailSourceLocation((e.target as HTMLInputElement).value)"
                  placeholder="https://example.com/document.pdf"
                />
              </div>
              <div class="knowledge-documents-stack-2">
                <div class="knowledge-documents-form-item">
                  <div>
                    <div class="knowledge-documents-section-6">开启定时拉取</div>
                    <div class="knowledge-documents-section-16">开启后按频率自动更新文档</div>
                  </div>
                  <Checkbox
                    :modelValue="detailScheduleEnabled"
                    :onUpdate:modelValue="
                      (checked: boolean | 'indeterminate') => setDetailScheduleEnabled(Boolean(checked))
                    "
                  />
                </div>
                <template v-if="detailScheduleEnabled">
                  <div>
                    <div class="knowledge-documents-section-14">拉取频率（Cron表达式）</div>
                    <Input
                      :value="detailScheduleCron"
                      :onInput="(e: Event) => setDetailScheduleCron((e.target as HTMLInputElement).value)"
                      placeholder="0 0 * * * (每小时)"
                    />
                    <div class="knowledge-documents-section-17"
                      >例如：0 0 * * * (每小时)，0 0 0 * * * (每天)</div
                    >
                  </div>
                </template>
              </div>
            </template>
            <div>
              <div class="knowledge-documents-section-14">处理模式</div>
              <Select :modelValue="detailProcessMode" @update:modelValue="setDetailProcessMode">
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="chunk">分块策略</SelectItem>
                  <SelectItem value="pipeline">数据通道</SelectItem>
                </SelectContent>
              </Select>
              <div class="knowledge-documents-section-17"
                >分块策略：直接分块；数据通道：使用Pipeline清洗</div
              >
            </div>
            <template v-if="detailProcessMode === 'pipeline'">
              <div>
                <div class="knowledge-documents-section-14">数据通道</div>
                <Select :modelValue="detailPipelineId" @update:modelValue="setDetailPipelineId">
                  <SelectTrigger>
                    <SelectValue placeholder="选择数据通道" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem v-for="p in detailPipelines" :key="p.id" :value="String(p.id)">{{
                      p.name
                    }}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </template>
            <template v-if="detailProcessMode === 'chunk'">
              <div class="knowledge-documents-stack-2">
                <p class="knowledge-documents-text-3"
                  >切法由文档结构决定：标题、表格、代码、列表各按自身边界切分，每块自动带上所属章节</p
                >
                <template v-if="showDetailParseProfile">
                  <div>
                    <div class="knowledge-documents-section-14">{{ specSchema?.parseProfileLabel }}</div>
                    <Select :modelValue="detailParseProfile" @update:modelValue="setDetailParseProfile">
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem
                          v-for="option in specSchema?.parseProfiles ?? []"
                          :key="option.value"
                          :value="option.value"
                          >{{ option.label }}</SelectItem
                        >
                      </SelectContent>
                    </Select>
                    <div class="knowledge-documents-section-17">{{
                      specSchema?.parseProfiles.find((o) => o.value === detailParseProfile)?.hint ?? ''
                    }}</div>
                  </div>
                </template>
                <div class="knowledge-documents-row-2">
                  <button
                    type="button"
                    role="switch"
                    :aria-checked="detailNoChunk"
                    @click="handleDetailNoChunkToggle"
                    :class="
                      cn(
                        'knowledge-documents-button-4',
                        detailNoChunk ? 'knowledge-documents-button-5' : 'knowledge-documents-button-6'
                      )
                    "
                  >
                    <span
                      :class="
                        cn(
                          'knowledge-documents-marker',
                          detailNoChunk ? 'knowledge-documents-marker-2' : 'knowledge-documents-marker-3'
                        )
                      "
                    ></span>
                  </button>
                  <div>
                    <div class="knowledge-documents-section-6">整篇不分块</div>
                    <div class="knowledge-documents-section-16">开启后整个文档作为一个块入库</div>
                  </div>
                </div>
                <div>
                  <AdvancedToggle
                    :open="detailShowAdvanced"
                    @toggle="() => setDetailShowAdvanced((v) => !v)"
                  />
                  <template v-if="detailShowAdvanced">
                    <div :class="cn('knowledge-documents-grid', budgetGridCols(detailBudgetFields.length))">
                      <div v-for="field in detailBudgetFields" :key="field.key" class="knowledge-documents-stack-5">
                        <BudgetLabelRow :field="field">
                          <span class="knowledge-documents-section-8">{{ field.label }}</span>
                        </BudgetLabelRow>
                        <Input
                          type="number"
                          :min="field.min"
                          :max="field.max"
                          :value="detailConfigValues[field.key] ?? String(field.defaultValue)"
                          :disabled="detailNoChunk"
                          :onInput="
                            (e: Event) =>
                              handleDetailBudgetChange(field.key, (e.target as HTMLInputElement).value)
                          "
                        />
                        <div class="knowledge-documents-section-5">{{ field.hint }}</div>
                      </div>
                    </div>
                  </template>
                </div>
              </div>
            </template>
          </div>
        </template>
        <DialogFooter>
          <Button variant="outline" @click="() => setDetailTarget(null)" :disabled="detailSaving"
            >关闭</Button
          >
          <Button @click="handleDetailSave" :disabled="detailSaving || !detailName.trim()">{{
            detailSaving ? '保存中...' : '保存'
          }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog
      :open="Boolean(previewTarget)"
      :onUpdate:open="(open: boolean) => (!open ? setPreviewTarget(null) : null)"
    >
      <DialogContent
        :hideClose="true"
        :className="
          previewTarget?.fileType === 'pdf' ||
          isDocxType(previewTarget?.fileType) ||
          isSpreadsheetType(previewTarget?.fileType) ||
          isImageType(previewTarget?.fileType)
            ? 'knowledge-documents-dialog-content-2'
            : 'knowledge-documents-dialog-content-3'
        "
        :onOpenAutoFocus="(e: Event) => e.preventDefault()"
        @close-auto-focus="clearFocusOnDialogClose"
      >
        <div class="knowledge-documents-section-18">
          <span class="knowledge-documents-label-8">{{
            previewTarget?.docName || '预览'
          }}</span>
          <DialogClose
            class="knowledge-documents-dialog-close"
          >
            <X class="knowledge-documents-info" />
          </DialogClose>
        </div>
        <template v-if="previewTarget">
          <DocumentPreview
            :docId="String(previewTarget.id)"
            :fileType="previewTarget.fileType"
            :docName="previewTarget.docName"
          />
        </template>
      </DialogContent>
    </Dialog>
    <Dialog
      :open="Boolean(logTarget)"
      :onUpdate:open="(open: boolean) => (!open ? setLogTarget(null) : null)"
    >
      <DialogContent
        className="sidebar-scroll knowledge-documents-dialog-content-4"
        :onOpenAutoFocus="(e: Event) => e.preventDefault()"
        @close-auto-focus="clearFocusOnDialogClose"
      >
        <DialogHeader>
          <DialogTitle>分块详情</DialogTitle>
          <DialogDescription>文档 [{{ logTarget?.docName }}] 的分块执行日志</DialogDescription>
        </DialogHeader>
        <template v-if="logLoading">
          <div class="knowledge-documents-section-9">加载中...</div>
        </template>
        <template v-else>
          <template v-if="logData && logData.records.length > 0">
            <div class="knowledge-documents-form">
              <div v-for="log in logData.records.slice(0, 1)" :key="log.id" class="knowledge-documents-form">
                <div class="knowledge-documents-form-item">
                  <div class="knowledge-documents-row-2">
                    <span
                      :class="
                        cn(
                          'knowledge-documents-label-9',
                          log.status === 'success'
                            ? 'knowledge-documents-label-10'
                            : log.status === 'failed'
                              ? 'knowledge-documents-label-11'
                              : 'knowledge-documents-label-12'
                        )
                      "
                      >{{ formatLogStatus(log.status) }}</span
                    >
                    <span class="knowledge-documents-section-16"
                      >{{ log.processMode === 'pipeline' ? '数据通道' : '直接分块'
                      }}{{
                        log.processMode === 'chunk' && parseProfileLabelOf(specSchema, log.parseProfile)
                          ? ` · ${parseProfileLabelOf(specSchema, log.parseProfile)}`
                          : ''
                      }}{{
                        log.processMode === 'pipeline' && (log.pipelineName || log.pipelineId)
                          ? ` · ${log.pipelineName || log.pipelineId}`
                          : ''
                      }}</span
                    >
                  </div>
                  <span class="knowledge-documents-label-13">
                    {{ log.chunkCount ?? 0 }}
                    {{ ' ' }}
                    <span class="knowledge-documents-label-14">块</span>
                  </span>
                </div>
                <div
                  :class="
                    cn(
                      'knowledge-documents-grid-2',
                      log.processMode?.toLowerCase() === 'pipeline'
                        ? 'knowledge-documents-section-19'
                        : 'knowledge-documents-section-20'
                    )
                  "
                >
                  <template v-if="!(log.processMode?.toLowerCase() === 'pipeline')">
                    <div class="knowledge-documents-section-21">
                      <div class="knowledge-documents-section-22">文本提取</div>
                      <div class="knowledge-documents-section-23">{{
                        formatDuration(log.extractDuration)
                      }}</div>
                    </div>
                  </template>
                  <div class="knowledge-documents-section-21">
                    <div class="knowledge-documents-section-22">{{
                      log.processMode?.toLowerCase() === 'pipeline' ? '数据通道耗时' : '分块耗时'
                    }}</div>
                    <div class="knowledge-documents-section-23">{{
                      formatDuration(log.chunkDuration)
                    }}</div>
                  </div>
                  <template v-if="!(log.processMode?.toLowerCase() === 'pipeline')">
                    <div class="knowledge-documents-section-21">
                      <div class="knowledge-documents-section-22">向量化</div>
                      <div class="knowledge-documents-section-23">{{
                        formatDuration(log.embedDuration)
                      }}</div>
                    </div>
                  </template>
                  <div class="knowledge-documents-section-21">
                    <div class="knowledge-documents-section-22">持久化</div>
                    <div class="knowledge-documents-section-23">{{
                      formatDuration(log.persistDuration)
                    }}</div>
                  </div>
                  <div class="knowledge-documents-section-21">
                    <div class="knowledge-documents-section-22">其他</div>
                    <div class="knowledge-documents-section-23">{{
                      formatDuration(log.otherDuration)
                    }}</div>
                  </div>
                  <div class="knowledge-documents-section-24">
                    <div class="knowledge-documents-section-25">总耗时</div>
                    <div class="knowledge-documents-section-26">{{
                      formatDuration(log.totalDuration)
                    }}</div>
                  </div>
                </div>
                <div class="knowledge-documents-row-9">
                  <span>执行时间</span>
                  <span class="knowledge-documents-label-15">{{ formatFullDateTime(log.startTime) }}</span>
                  <span>~</span>
                  <span class="knowledge-documents-label-15">{{
                    log.endTime ? formatFullDateTime(log.endTime) : '进行中'
                  }}</span>
                </div>
                <template v-if="log.errorMessage">
                  <div class="knowledge-documents-section-27">
                    <div class="knowledge-documents-section-28">错误信息</div>
                    <div class="knowledge-documents-form-description">{{ log.errorMessage }}</div>
                  </div>
                </template>
              </div>
            </div>
          </template>
          <template v-else>
            <div class="knowledge-documents-section-9">暂无分块日志</div>
          </template>
        </template>
        <DialogFooter>
          <Button variant="outline" @click="() => setLogTarget(null)">关闭</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <template v-if="selectedIds.size > 0">
      <div class="knowledge-documents-section-29">
        <div
          class="knowledge-documents-section-30"
        >
          <div class="knowledge-documents-row-2">
            <Check class="knowledge-documents-check" />
            <span class="knowledge-documents-label-16">{{ '已选 ' }}{{ selectedIds.size }}{{ ' 项' }}</span>
            <div class="knowledge-documents-section-31"></div>
            <button
              type="button"
              @click="handleBatchChunk"
              :disabled="batchOperating"
              class="knowledge-documents-button-9"
            >
              <PlayCircle class="knowledge-documents-chevron-down" />
              批量分块
            </button>
            <button
              type="button"
              @click="() => setBatchDeleteOpen(true)"
              :disabled="batchOperating"
              class="knowledge-documents-button-10"
            >
              <Trash2 class="knowledge-documents-chevron-down" />
              删除
            </button>
            <div class="knowledge-documents-section-31"></div>
            <button
              type="button"
              @click="() => setSelectedIds(new Set())"
              class="knowledge-documents-button-11"
            >
              <X class="knowledge-documents-chevron-down" />
            </button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
:global(.knowledge-documents-row) {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

:global(.knowledge-documents-button) {
  color: hsl(var(--muted-foreground) / 0.5);
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.knowledge-documents-button:hover) {
  color: hsl(var(--foreground));
}

:global(.knowledge-documents-info) {
  height: 0.875rem;
  width: 0.875rem;
}

:global(.knowledge-documents-tooltip-content) {
  max-width: 16rem;
}

:global(.knowledge-documents-text) {
  line-height: 1.625;
}

:global(.knowledge-documents-label) {
  margin-left: auto;
  white-space: nowrap;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  color: hsl(var(--muted-foreground) / 0.6);
}

:global(.knowledge-documents-button-2) {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.knowledge-documents-button-2:hover) {
  color: hsl(var(--foreground));
}

:global(.knowledge-documents-chevron-down) {
  height: 1rem;
  width: 1rem;
}

:global(.knowledge-documents-label-2) {
  margin-left: 0.25rem;
  font-size: 0.75rem;
  line-height: 1rem;
}

:global(.knowledge-documents-label-3) {
  cursor: default;
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:global(.knowledge-documents-label-4) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: hsl(var(--muted-foreground) / 0.35);
}

:global(.knowledge-documents-dialog-content) {
  max-height: 90vh;
  overflow-y: auto;
}

:global(.knowledge-documents-form > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:global(.knowledge-documents-stack) {
  display: flex;
  cursor: pointer;
  user-select: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border-radius: 0.5rem;
  border-width: 2px;
  border-style: dashed;
  padding: 1.5rem;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.knowledge-documents-section) {
  border-color: hsl(var(--primary));
  background-color: hsl(var(--primary) / 0.05);
}

:global(.knowledge-documents-section-2) {
  border-color: hsl(var(--muted-foreground) / 0.25);
}

:global(.knowledge-documents-section-2:hover) {
  border-color: hsl(var(--primary) / 0.5);
  background-color: hsl(var(--muted) / 0.5);
}

:global(.knowledge-documents-section-3) {
  border-color: hsl(var(--primary) / 0.4);
  background-color: hsl(var(--muted) / 0.3);
}

:global(.knowledge-documents-input) {
  display: none;
}

:global(.knowledge-documents-file-up) {
  height: 1.75rem;
  width: 1.75rem;
  color: hsl(var(--primary));
}

:global(.knowledge-documents-section-4) {
  word-break: break-all;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  text-align: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
}

:global(.knowledge-documents-section-5) {
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.knowledge-documents-button-3) {
  height: 1.75rem;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.knowledge-documents-button-3:hover) {
  color: hsl(var(--foreground));
}

:global(.knowledge-documents-x) {
  margin-right: 0.25rem;
  height: 0.75rem;
  width: 0.75rem;
}

:global(.knowledge-documents-file-up-2) {
  height: 1.75rem;
  width: 1.75rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.knowledge-documents-section-6) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
}

:global(.knowledge-documents-stack-2 > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.75rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.75rem * var(--tw-space-y-reverse));
}

:global(.knowledge-documents-stack-2) {
  border-radius: 0.5rem;
  border-width: 1px;
  padding: 0.75rem;
}

:global(.knowledge-documents-form-item) {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

:global(.knowledge-documents-form-label) {
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 400;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.knowledge-documents-section-7) {
  padding-top: 1.5rem;
  padding-bottom: 1.5rem;
  text-align: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.knowledge-documents-stack-3 > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.75rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.75rem * var(--tw-space-y-reverse));
}

:global(.knowledge-documents-text-2) {
  font-size: 0.75rem;
  line-height: 1.625;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.knowledge-documents-row-2) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

:global(.knowledge-documents-button-4) {
  position: relative;
  display: inline-flex;
  height: 1.25rem;
  width: 2.25rem;
  align-items: center;
  border-radius: 9999px;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.knowledge-documents-button-4:focus) {
  outline: 2px solid transparent;
  outline-offset: 2px;
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-color: hsl(var(--ring));
  --tw-ring-offset-width: 2px;
  --tw-ring-offset-color: hsl(var(--background));
}

:global(.knowledge-documents-button-5) {
  --tw-bg-opacity: 1;
  background-color: rgb(37 99 235 / var(--tw-bg-opacity, 1));
}

:global(.knowledge-documents-button-6) {
  --tw-bg-opacity: 1;
  background-color: rgb(226 232 240 / var(--tw-bg-opacity, 1));
}

:global(.knowledge-documents-marker) {
  display: inline-block;
  height: 1rem;
  width: 1rem;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
  border-radius: 9999px;
  background-color: hsl(var(--background));
  --tw-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1);
  --tw-shadow-colored: 0 1px 3px 0 var(--tw-shadow-color), 0 1px 2px -1px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
  transition-property: transform;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.knowledge-documents-marker-2) {
  --tw-translate-x: 1rem;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:global(.knowledge-documents-marker-3) {
  --tw-translate-x: 0.25rem;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:global(.knowledge-documents-section-8) {
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
}

:global(.knowledge-documents-grid) {
  margin-top: 0.75rem;
  display: grid;
  gap: 1rem;
}

:global(.knowledge-documents-form-description) {
  font-size: 0.75rem;
  line-height: 1rem;
}

:where(.knowledge-documents-file-up-3):is(.knowledge-documents-file-up-3) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.knowledge-documents-stack-4):is(.knowledge-documents-stack-4) {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

:where(.knowledge-documents-row-3):is(.knowledge-documents-row-3) {
  display: flex;
  flex: 1 1 0%;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
}

:where(.knowledge-documents-input-2):is(.knowledge-documents-input-2) {
  max-width: 20rem;
}

:where(.knowledge-documents-select-trigger):is(.knowledge-documents-select-trigger) {
  width: 160px;
}

:where(.knowledge-documents-section-9):is(.knowledge-documents-section-9) {
  padding-top: 2rem;
  padding-bottom: 2rem;
  text-align: center;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.ui-table-wrap) :deep(.knowledge-documents-table) {
  min-width: 910px;
}

:where(.knowledge-documents-table-head):is(.knowledge-documents-table-head) {
  width: 40px;
}

:where(.knowledge-documents-table-head-2):is(.knowledge-documents-table-head-2) {
  width: 280px;
}

:where(.knowledge-documents-table-head-3):is(.knowledge-documents-table-head-3) {
  width: 110px;
}

:where(.knowledge-documents-table-head-4):is(.knowledge-documents-table-head-4) {
  width: 70px;
}

:where(.knowledge-documents-table-head-5):is(.knowledge-documents-table-head-5) {
  width: 80px;
}

:where(.knowledge-documents-table-head-6):is(.knowledge-documents-table-head-6) {
  width: 120px;
}

:where(.knowledge-documents-table-head-7):is(.knowledge-documents-table-head-7) {
  width: 170px;
}

:where(.knowledge-documents-table-head-8):is(.knowledge-documents-table-head-8) {
  width: 170px;
  text-align: left;
}

:where(.knowledge-documents-row-4):is(.knowledge-documents-row-4) {
  display: flex;
  min-width: 0px;
  max-width: 320px;
  align-items: center;
  gap: 0.625rem;
}

:where(.knowledge-documents-component):is(.knowledge-documents-component) {
  height: 1rem;
  width: 1rem;
  flex-shrink: 0;
}

:where(.knowledge-documents-section-10):is(.knowledge-documents-section-10) {
  min-width: 0px;
  flex: 1 1 0%;
}

:where(.knowledge-documents-row-5):is(.knowledge-documents-row-5) {
  display: flex;
  min-width: 0px;
  align-items: center;
  gap: 0.375rem;
}

:where(.knowledge-documents-button-7):is(.knowledge-documents-button-7) {
  display: block;
  min-width: 0px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(15 23 42 / var(--tw-text-opacity, 1));
  text-underline-offset: 4px;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.knowledge-documents-button-7):is(.knowledge-documents-button-7):hover {
  --tw-text-opacity: 1;
  color: rgb(79 70 229 / var(--tw-text-opacity, 1));
  text-decoration-line: underline;
}

:where(.knowledge-documents-label-5):is(.knowledge-documents-label-5) {
  flex-shrink: 0;
  border-radius: 9999px;
  --tw-bg-opacity: 1;
  background-color: rgb(255 251 235 / var(--tw-bg-opacity, 1));
  padding-left: 0.375rem;
  padding-right: 0.375rem;
  padding-top: 1px;
  padding-bottom: 1px;
  font-size: 10px;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(180 83 9 / var(--tw-text-opacity, 1));
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-opacity: 1;
  --tw-ring-color: rgb(253 230 138 / var(--tw-ring-opacity, 1));
}

:where(.knowledge-documents-section-11):is(.knowledge-documents-section-11) {
  margin-top: 0.125rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-documents-row-6):is(.knowledge-documents-row-6) {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-documents-marker-4):is(.knowledge-documents-marker-4) {
  height: 0.5rem;
  width: 0.5rem;
  border-radius: 9999px;
}

:where(.knowledge-documents-marker-5):is(.knowledge-documents-marker-5) {
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:where(.knowledge-documents-label-6):is(.knowledge-documents-label-6) {
  color: hsl(var(--muted-foreground) / 0.5);
}

:where(.knowledge-documents-row-7):is(.knowledge-documents-row-7) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.knowledge-documents-eye):is(.knowledge-documents-eye) {
  margin-right: 0.25rem;
  height: 1rem;
  width: 1rem;
}

:where(.knowledge-documents-button-8):is(.knowledge-documents-button-8) {
  height: 2rem;
  width: 2rem;
}

:where(.knowledge-documents-dropdown-menu-item):is(.knowledge-documents-dropdown-menu-item) {
  color: hsl(var(--destructive));
}

:where(.knowledge-documents-dropdown-menu-item):is(.knowledge-documents-dropdown-menu-item):focus {
  color: hsl(var(--destructive));
}

:where(.knowledge-documents-row-8):is(.knowledge-documents-row-8) {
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

:where(.knowledge-documents-alert-dialog-action):is(.knowledge-documents-alert-dialog-action) {
  background-color: hsl(var(--destructive));
  color: hsl(var(--destructive-foreground));
}

:where(.knowledge-documents-stack-5):is(.knowledge-documents-stack-5) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:where(.knowledge-documents-section-12):is(.knowledge-documents-section-12) {
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(217 119 6 / var(--tw-text-opacity, 1));
}

:where(.knowledge-documents-section-13):is(.knowledge-documents-section-13) {
  border-radius: 0.375rem;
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

:where(.knowledge-documents-label-7):is(.knowledge-documents-label-7) {
  font-weight: 600;
}

:where(.knowledge-documents-alert-dialog-action-2):is(.knowledge-documents-alert-dialog-action-2) {
  background-color: hsl(var(--destructive));
  color: hsl(var(--destructive-foreground));
}

:where(.knowledge-documents-alert-dialog-action-2):is(.knowledge-documents-alert-dialog-action-2):hover {
  background-color: hsl(var(--destructive) / 0.9);
}

:where(.knowledge-documents-section-14):is(.knowledge-documents-section-14) {
  margin-bottom: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
}

:where(.knowledge-documents-section-15):is(.knowledge-documents-section-15) {
  display: flex;
  height: 2.25rem;
  align-items: center;
  border-radius: 0.375rem;
  border-width: 1px;
  border-color: hsl(var(--input));
  background-color: hsl(var(--muted));
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-documents-section-16):is(.knowledge-documents-section-16) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-documents-section-17):is(.knowledge-documents-section-17) {
  margin-top: 0.25rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-documents-text-3):is(.knowledge-documents-text-3) {
  font-size: 0.875rem;
  line-height: 1.625;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.knowledge-documents-dialog-content-2) {
  display: flex;
  height: 92vh;
  flex-direction: column;
  overflow: hidden;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding: 0px;
}

:global(.knowledge-documents-dialog-content-3) {
  display: flex;
  max-height: 90vh;
  flex-direction: column;
  overflow: hidden;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding: 0px;
}

:where(.knowledge-documents-section-18):is(.knowledge-documents-section-18) {
  position: sticky;
  top: 0px;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom-width: 1px;
  background-color: hsl(var(--card));
  padding-left: 1.5rem;
  padding-right: 1.5rem;
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
}

:where(.knowledge-documents-label-8):is(.knowledge-documents-label-8) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-documents-dialog-close):is(.knowledge-documents-dialog-close) {
  border-radius: 0.375rem;
  padding: 0.375rem;
  opacity: 0.5;
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.knowledge-documents-dialog-close):is(.knowledge-documents-dialog-close):hover {
  background-color: hsl(var(--muted));
  opacity: 1;
}

:where(.knowledge-documents-dialog-close):is(.knowledge-documents-dialog-close):focus-visible {
  outline: 2px solid transparent;
  outline-offset: 2px;
}

:global(.knowledge-documents-dialog-content-4) {
  max-height: 90vh;
  overflow-y: auto;
}

:where(.knowledge-documents-label-9):is(.knowledge-documents-label-9) {
  display: inline-flex;
  align-items: center;
  border-radius: 9999px;
  padding-left: 0.625rem;
  padding-right: 0.625rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
}

:where(.knowledge-documents-label-10):is(.knowledge-documents-label-10) {
  --tw-bg-opacity: 1;
  background-color: rgb(236 253 245 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(4 120 87 / var(--tw-text-opacity, 1));
}

:where(.knowledge-documents-label-11):is(.knowledge-documents-label-11) {
  --tw-bg-opacity: 1;
  background-color: rgb(254 242 242 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(185 28 28 / var(--tw-text-opacity, 1));
}

:where(.knowledge-documents-label-12):is(.knowledge-documents-label-12) {
  --tw-bg-opacity: 1;
  background-color: rgb(255 251 235 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(180 83 9 / var(--tw-text-opacity, 1));
}

:where(.knowledge-documents-label-13):is(.knowledge-documents-label-13) {
  font-size: 1.5rem;
  line-height: 2rem;
  font-weight: 600;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:where(.knowledge-documents-label-14):is(.knowledge-documents-label-14) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 400;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-documents-grid-2):is(.knowledge-documents-grid-2) {
  display: grid;
  gap: 0.75rem;
}

:where(.knowledge-documents-section-19):is(.knowledge-documents-section-19) {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

:where(.knowledge-documents-section-20):is(.knowledge-documents-section-20) {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

:where(.knowledge-documents-section-21):is(.knowledge-documents-section-21) {
  border-radius: 0.5rem;
  border-width: 1px;
  background-color: rgb(248 250 252 / 0.5);
  padding: 0.75rem;
}

:where(.knowledge-documents-section-22):is(.knowledge-documents-section-22) {
  margin-bottom: 0.25rem;
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-documents-section-23):is(.knowledge-documents-section-23) {
  font-size: 1.125rem;
  line-height: 1.75rem;
  font-weight: 600;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:where(.knowledge-documents-section-24):is(.knowledge-documents-section-24) {
  border-radius: 0.5rem;
  border-width: 1px;
  --tw-bg-opacity: 1;
  background-color: rgb(239 246 255 / var(--tw-bg-opacity, 1));
  padding: 0.75rem;
}

:where(.knowledge-documents-section-25):is(.knowledge-documents-section-25) {
  margin-bottom: 0.25rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.knowledge-documents-section-26):is(.knowledge-documents-section-26) {
  font-size: 1.125rem;
  line-height: 1.75rem;
  font-weight: 700;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.knowledge-documents-row-9):is(.knowledge-documents-row-9) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:where(.knowledge-documents-label-15):is(.knowledge-documents-label-15) {
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:where(.knowledge-documents-section-27):is(.knowledge-documents-section-27) {
  border-radius: 0.5rem;
  --tw-bg-opacity: 1;
  background-color: rgb(254 242 242 / var(--tw-bg-opacity, 1));
  padding: 0.75rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(220 38 38 / var(--tw-text-opacity, 1));
}

:where(.knowledge-documents-section-28):is(.knowledge-documents-section-28) {
  margin-bottom: 0.25rem;
  font-weight: 500;
}

:where(.knowledge-documents-section-29):is(.knowledge-documents-section-29) {
  position: fixed;
  left: 0px;
  right: 0px;
  bottom: 1.5rem;
  z-index: 50;
  display: flex;
  justify-content: center;
}

:where(.knowledge-documents-section-30):is(.knowledge-documents-section-30) {
  animation: fade-up 0.35s ease-out;
  border-radius: 1rem;
  --tw-bg-opacity: 1;
  background-color: rgb(15 23 42 / var(--tw-bg-opacity, 1));
  padding-left: 1.25rem;
  padding-right: 1.25rem;
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(255 255 255 / var(--tw-text-opacity, 1));
  --tw-shadow: 0 10px 40px rgba(0,0,0,0.15);
  --tw-shadow-colored: 0 10px 40px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.knowledge-documents-check):is(.knowledge-documents-check) {
  height: 1rem;
  width: 1rem;
  --tw-text-opacity: 1;
  color: rgb(52 211 153 / var(--tw-text-opacity, 1));
}

:where(.knowledge-documents-label-16):is(.knowledge-documents-label-16) {
  font-weight: 500;
  --tw-numeric-spacing: tabular-nums;
  font-variant-numeric: var(--tw-ordinal) var(--tw-slashed-zero) var(--tw-numeric-figure) var(--tw-numeric-spacing) var(--tw-numeric-fraction);
}

:where(.knowledge-documents-section-31):is(.knowledge-documents-section-31) {
  margin-left: 0.25rem;
  margin-right: 0.25rem;
  height: 1.25rem;
  width: 1px;
  background-color: rgb(255 255 255 / 0.2);
}

:where(.knowledge-documents-button-9):is(.knowledge-documents-button-9) {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  border-radius: 0.5rem;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  color: rgb(255 255 255 / 0.8);
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.knowledge-documents-button-9):is(.knowledge-documents-button-9):hover {
  background-color: rgb(255 255 255 / 0.1);
  --tw-text-opacity: 1;
  color: rgb(255 255 255 / var(--tw-text-opacity, 1));
}

:where(.knowledge-documents-button-9):is(.knowledge-documents-button-9):disabled {
  opacity: 0.5;
}

:where(.knowledge-documents-button-10):is(.knowledge-documents-button-10) {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  border-radius: 0.5rem;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(248 113 113 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.knowledge-documents-button-10):is(.knowledge-documents-button-10):hover {
  background-color: rgb(255 255 255 / 0.1);
  --tw-text-opacity: 1;
  color: rgb(252 165 165 / var(--tw-text-opacity, 1));
}

:where(.knowledge-documents-button-10):is(.knowledge-documents-button-10):disabled {
  opacity: 0.5;
}

:where(.knowledge-documents-button-11):is(.knowledge-documents-button-11) {
  border-radius: 0.5rem;
  padding: 0.375rem;
  color: rgb(255 255 255 / 0.5);
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.knowledge-documents-button-11):is(.knowledge-documents-button-11):hover {
  background-color: rgb(255 255 255 / 0.1);
  color: rgb(255 255 255 / 0.8);
}

@media (min-width: 640px) {
  :global(.knowledge-documents-dialog-content) {
    max-width: 620px;
  }
}

@media (min-width: 640px) {
  :global(.knowledge-documents-dialog-content-2) {
    max-width: 1100px;
  }
}

@media (min-width: 640px) {
  :global(.knowledge-documents-dialog-content-3) {
    max-width: 900px;
  }
}

@media (min-width: 640px) {
  :global(.knowledge-documents-dialog-content-4) {
    max-width: 800px;
  }
}

@media (min-width: 768px) {
  :where(.knowledge-documents-section-19):is(.knowledge-documents-section-19) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 768px) {
  :where(.knowledge-documents-section-20):is(.knowledge-documents-section-20) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  :where(.knowledge-documents-stack-4):is(.knowledge-documents-stack-4) {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

@media (min-width: 1024px) {
  :where(.knowledge-documents-section-20):is(.knowledge-documents-section-20) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@keyframes fade-up {
    0% {
        opacity: 0;
        transform: translateY(10px)
    }
    100% {
        opacity: 1;
        transform: translateY(0)
    }
}

:global(.knowledge-status-unknown) {
  background-color: hsl(var(--muted-foreground) / 0.4);
}

:global(.knowledge-status-ready) {
  background-color: #10b981;
}

:global(.knowledge-status-failed) {
  background-color: #ef4444;
}

:global(.knowledge-status-processing) {
  background-color: #f59e0b;
}

:global(.knowledge-status-pending) {
  background-color: #94a3b8;
}

:global(.knowledge-file-pdf) {
  color: #ef4444;
}

:global(.knowledge-file-document) {
  color: #3b82f6;
}

:global(.knowledge-file-word) {
  color: #2563eb;
}

:global(.knowledge-file-plain-text) {
  color: #64748b;
}

:global(.knowledge-file-spreadsheet) {
  color: #16a34a;
}

:global(.knowledge-file-image) {
  color: #10b981;
}

:global(.knowledge-file-link) {
  color: #a855f7;
}

:global(.knowledge-file-generic) {
  color: #94a3b8;
}

@media (min-width: 768px) {
  .knowledge-budget-grid-pair {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .knowledge-budget-grid-trio {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
