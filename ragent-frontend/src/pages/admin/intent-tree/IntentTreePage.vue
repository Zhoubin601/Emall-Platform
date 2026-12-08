<script setup lang="ts">
import IntentTreeNode from './IntentTreeNode.vue'
import { KIND_OPTIONS, LEVEL_OPTIONS, resolveKindBadge, resolveKindLabel, resolveLevelLabel } from './intentLabels'
defineOptions({
  name: 'IntentTreePage',
  inheritAttrs: false
})
import {
  createVNode,
  createTextVNode,
  mergeProps,
  defineComponent,
  computed,
  shallowRef
} from 'vue'
import { refSetter, mountEffect, watchEffectWithCleanup } from '@/composables/component'
import { Pencil, Plus, RefreshCw, Trash2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { zodResolver } from '@/composables/useForm'
import { useForm } from '@/composables/useForm'
import * as z from 'zod'
import { useRoute } from 'vue-router'
import { Badge } from '@/components/ui/badge.vue'
import { Button } from '@/components/ui/button.vue'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.vue'
import { Checkbox } from '@/components/ui/checkbox.vue'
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
import { Textarea } from '@/components/ui/textarea.vue'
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
import { cn } from '@/lib/utils'
import type { KnowledgeBase } from '@/services/knowledgeService'
import { getKnowledgeBases } from '@/services/knowledgeService'
import { getErrorMessage } from '@/utils/error'
import type {
  IntentNodeCreatePayload,
  IntentNodeTree,
  IntentNodeUpdatePayload
} from '@/services/intentTreeService'
import {
  createIntentNode,
  deleteIntentNode,
  getIntentTree,
  updateIntentNode
} from '@/services/intentTreeService'
import KnowledgeBaseMultiSelect from './KnowledgeBaseMultiSelect.vue'
const ROOT_PARENT = '__ROOT__'
const formSchema = z.object({
  name: z.string().min(1, '请输入节点名称').max(50, '名称不能超过50个字符'),
  intentCode: z
    .string()
    .min(1, '请输入意图标识')
    .max(80, '意图标识过长')
    .regex(/^[a-zA-Z0-9_-]+$/, '仅支持字母、数字、-和_'),
  level: z.number(),
  kind: z.number(),
  parentCode: z.string().optional(),
  collectionNames: z.array(z.string()),
  mcpToolId: z.string().optional(),
  requireConfirm: z.boolean(),
  description: z.string().optional(),
  examplesText: z.string().optional(),
  topK: z.number().int().positive('TopK 必须大于 0').optional(),
  sortOrder: z.number().int().optional(),
  enabled: z.boolean(),
  promptSnippet: z.string().optional(),
  promptTemplate: z.string().optional()
})
type FormValues = z.infer<typeof formSchema>
type TreeOption = {
  label: string
  value: string
  node: IntentNodeTree | null
  depth: number
}
const parseExamples = (value?: string | null) => {
  if (!value) return []
  try {
    const parsed = JSON.parse(value)
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item)).filter(Boolean)
    }
  } catch {
    // Ignore parse errors and fall back to plain text parsing.
  }
  return value
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean)
}
const buildTreeOptions = (nodes: IntentNodeTree[], prefix = '', depth = 0, result: TreeOption[] = []) => {
  nodes.forEach((node) => {
    const label = prefix ? `${prefix} > ${node.name}` : node.name
    result.push({
      label,
      value: node.intentCode,
      node,
      depth
    })
    if (node.children && node.children.length > 0) {
      buildTreeOptions(node.children, label, depth + 1, result)
    }
  })
  return result
}
const findNodeByCode = (nodes: IntentNodeTree[], code: string | null): IntentNodeTree | null => {
  if (!code) return null
  for (const node of nodes) {
    if (node.intentCode === code) {
      return node
    }
    if (node.children && node.children.length > 0) {
      const found = findNodeByCode(node.children, code)
      if (found) return found
    }
  }
  return null
}
const resolveCollections = (node: { collectionNames?: string[] | null; collectionName?: string | null }) =>
  node.collectionNames?.length ? node.collectionNames : node.collectionName ? [node.collectionName] : []
interface IntentNodeDialogProps {
  open: boolean
  mode: 'create' | 'edit'
  parentNode: IntentNodeTree | null
  node: IntentNodeTree | null
  treeOptions: TreeOption[]
  knowledgeBases: KnowledgeBase[]
  onOpenChange: (open: boolean) => void
  onCreate: (payload: IntentNodeCreatePayload) => Promise<void>
  onUpdate: (id: number, payload: IntentNodeUpdatePayload) => Promise<void>
}
const IntentNodeDialog = defineComponent(
  (componentProps: IntentNodeDialogProps) => {
    const saving = shallowRef(false),
      setSaving = refSetter(saving)
    const resolvedDefaults = computed<FormValues>(() => {
      if (componentProps.mode === 'edit' && componentProps.node) {
        return {
          name: componentProps.node.name || '',
          intentCode: componentProps.node.intentCode || '',
          level: componentProps.node.level ?? 0,
          kind: componentProps.node.kind ?? 0,
          parentCode: componentProps.node.parentCode || ROOT_PARENT,
          collectionNames: componentProps.node.collectionNames?.length
            ? componentProps.node.collectionNames
            : componentProps.node.collectionName
              ? [componentProps.node.collectionName]
              : [],
          mcpToolId: componentProps.node.mcpToolId || '',
          requireConfirm: componentProps.node.requireConfirm === 1,
          description: componentProps.node.description || '',
          examplesText: parseExamples(componentProps.node.examples).join('\n'),
          topK: componentProps.node.topK ?? undefined,
          sortOrder: componentProps.node.sortOrder ?? 0,
          enabled: componentProps.node.enabled !== 0,
          promptSnippet: componentProps.node.promptSnippet || '',
          promptTemplate: componentProps.node.promptTemplate || ''
        }
      }
      const nextLevel = componentProps.parentNode
        ? Math.min((componentProps.parentNode.level ?? 0) + 1, 2)
        : 0
      const parentKind = componentProps.parentNode?.kind ?? 0
      return {
        name: '',
        intentCode: '',
        level: nextLevel,
        kind: parentKind,
        parentCode: componentProps.parentNode?.intentCode || ROOT_PARENT,
        collectionNames: [],
        mcpToolId: '',
        requireConfirm: false,
        description: '',
        examplesText: '',
        topK: undefined,
        sortOrder: 0,
        enabled: true,
        promptSnippet: '',
        promptTemplate: ''
      }
    })
    const form = computed(() =>
      useForm<FormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: resolvedDefaults.value
      })
    )
    const parentOptions = computed(() => {
      const editing = componentProps.node
      const filtered =
        componentProps.mode === 'edit' && editing
          ? componentProps.treeOptions.filter((item) => item.value !== editing.intentCode)
          : componentProps.treeOptions
      const rootOption: TreeOption = {
        label: 'ROOT',
        value: ROOT_PARENT,
        node: null,
        depth: 0
      }
      return [rootOption, ...filtered]
    })
    const handleSubmit = async (values: FormValues) => {
      const parentCode = values.parentCode === ROOT_PARENT ? null : values.parentCode || null
      const examples = values.examplesText
        ? values.examplesText
            .split('\n')
            .map((item) => item.trim())
            .filter(Boolean)
        : []
      if (values.kind === 0 && values.level === 2 && values.collectionNames.length === 0) {
        form.value.setError('collectionNames', {
          message: 'TOPIC 节点请至少选择一个知识库'
        })
        return
      }
      if (values.kind === 2 && !values.mcpToolId?.trim()) {
        form.value.setError('mcpToolId', {
          message: 'MCP节点必须填写工具ID'
        })
        return
      }

      // 非 MCP 节点回落 0，与后端 normalizeRequireConfirm 同口径
      const requireConfirm = values.kind === 2 && values.requireConfirm ? 1 : 0
      setSaving(true)
      try {
        if (componentProps.mode === 'create') {
          const payload: IntentNodeCreatePayload = {
            collectionNames: values.kind === 0 ? values.collectionNames : [],
            intentCode: values.intentCode.trim(),
            name: values.name.trim(),
            level: values.level,
            parentCode,
            description: values.description?.trim() || undefined,
            examples: examples.length > 0 ? examples : undefined,
            kind: values.kind,
            topK: values.topK ?? undefined,
            sortOrder: values.sortOrder ?? 0,
            enabled: values.enabled ? 1 : 0,
            mcpToolId: values.kind === 2 ? values.mcpToolId?.trim() || undefined : undefined,
            requireConfirm,
            promptSnippet: values.kind === 2 ? undefined : values.promptSnippet?.trim() || undefined,
            promptTemplate: values.kind === 2 ? undefined : values.promptTemplate?.trim() || undefined
          }
          await componentProps.onCreate(payload)
        } else if (componentProps.node) {
          const payload: IntentNodeUpdatePayload = {
            name: values.name.trim(),
            level: values.level,
            parentCode,
            description: values.description?.trim() || undefined,
            examples: examples.length > 0 ? examples : undefined,
            collectionNames: values.kind === 0 ? values.collectionNames : [],
            mcpToolId: values.kind === 2 ? values.mcpToolId?.trim() || undefined : undefined,
            requireConfirm,
            kind: values.kind,
            topK: values.topK ?? undefined,
            sortOrder: values.sortOrder ?? 0,
            enabled: values.enabled ? 1 : 0,
            promptSnippet: values.kind === 2 ? undefined : values.promptSnippet?.trim() || undefined,
            promptTemplate: values.kind === 2 ? undefined : values.promptTemplate?.trim() || undefined
          }
          await componentProps.onUpdate(componentProps.node.id, payload)
        }
        componentProps.onOpenChange(false)
      } catch (error) {
        console.error(error)
        toast.error(getErrorMessage(error, componentProps.mode === 'create' ? '创建失败' : '更新失败'))
      } finally {
        setSaving(false)
      }
    }
    const kind = computed(() => form.value.watch('kind'))
    watchEffectWithCleanup(
      () => {
        if (componentProps.open) {
          form.value.reset(resolvedDefaults.value)
        }
      },
      () => [componentProps.open, resolvedDefaults.value, form.value]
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
                className: 'sidebar-scroll intent-tree-dialog-content'
              },
              {
                default: () => [
                  createVNode(DialogHeader, null, {
                    default: () => [
                      createVNode(DialogTitle, null, {
                        default: () => [componentProps.mode === 'create' ? '新建意图节点' : '编辑意图节点']
                      }),
                      createVNode(DialogDescription, null, {
                        default: () => [
                          componentProps.mode === 'create'
                            ? '配置意图节点的层级、类型与描述信息'
                            : '更新节点基础信息'
                        ]
                      })
                    ]
                  }),
                  createVNode(Form, form.value, {
                    default: () => [
                      createVNode(
                        'form',
                        {
                          class: 'intent-tree-form',
                          onSubmit: form.value.handleSubmit(handleSubmit)
                        },
                        [
                          createVNode(
                            'div',
                            {
                              class: 'intent-tree-grid'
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
                                          default: () => ['节点名称']
                                        }),
                                        createVNode(FormControl, null, {
                                          default: () => [
                                            createVNode(
                                              Input,
                                              mergeProps(
                                                {
                                                  placeholder: '例如：OA系统'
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
                                  name: 'intentCode',
                                  render: ({ field }: { field: any }) =>
                                    createVNode(FormItem, null, {
                                      default: () => [
                                        createVNode(FormLabel, null, {
                                          default: () => ['意图标识']
                                        }),
                                        createVNode(FormControl, null, {
                                          default: () => [
                                            createVNode(
                                              Input,
                                              mergeProps(
                                                {
                                                  placeholder: '例如：biz-oa'
                                                },
                                                field,
                                                {
                                                  disabled: componentProps.mode === 'edit'
                                                }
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
                          createVNode(
                            'div',
                            {
                              class: 'intent-tree-grid'
                            },
                            [
                              createVNode(
                                FormField,
                                {
                                  control: form.value.control,
                                  name: 'level',
                                  render: ({ field }: { field: any }) =>
                                    createVNode(FormItem, null, {
                                      default: () => [
                                        createVNode(FormLabel, null, {
                                          default: () => ['层级']
                                        }),
                                        createVNode(
                                          Select,
                                          {
                                            modelValue: String(field.value),
                                            'onUpdate:modelValue': (value: string) =>
                                              field.onChange(Number(value))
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
                                                          placeholder: '选择层级'
                                                        },
                                                        null
                                                      )
                                                    ]
                                                  })
                                                ]
                                              }),
                                              createVNode(SelectContent, null, {
                                                default: () => [
                                                  LEVEL_OPTIONS.map((option) =>
                                                    createVNode(
                                                      SelectItem,
                                                      {
                                                        key: option.value,
                                                        value: String(option.value)
                                                      },
                                                      {
                                                        default: () => [
                                                          option.label,
                                                          ' - ',
                                                          option.description
                                                        ]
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
                                FormField,
                                {
                                  control: form.value.control,
                                  name: 'kind',
                                  render: ({ field }: { field: any }) =>
                                    createVNode(FormItem, null, {
                                      default: () => [
                                        createVNode(FormLabel, null, {
                                          default: () => ['类型']
                                        }),
                                        createVNode(
                                          Select,
                                          {
                                            modelValue: String(field.value),
                                            'onUpdate:modelValue': (value: string) =>
                                              field.onChange(Number(value))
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
                                                          placeholder: '选择类型'
                                                        },
                                                        null
                                                      )
                                                    ]
                                                  })
                                                ]
                                              }),
                                              createVNode(SelectContent, null, {
                                                default: () => [
                                                  KIND_OPTIONS.map((option) =>
                                                    createVNode(
                                                      SelectItem,
                                                      {
                                                        key: option.value,
                                                        value: String(option.value)
                                                      },
                                                      {
                                                        default: () => [
                                                          option.label,
                                                          ' - ',
                                                          option.description
                                                        ]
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
                              )
                            ]
                          ),
                          createVNode(
                            FormField,
                            {
                              control: form.value.control,
                              name: 'parentCode',
                              render: ({ field }: { field: any }) =>
                                createVNode(FormItem, null, {
                                  default: () => [
                                    createVNode(FormLabel, null, {
                                      default: () => ['父节点']
                                    }),
                                    createVNode(
                                      Select,
                                      {
                                        modelValue: field.value || ROOT_PARENT,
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
                                                      placeholder: '选择父节点'
                                                    },
                                                    null
                                                  )
                                                ]
                                              })
                                            ]
                                          }),
                                          createVNode(SelectContent, null, {
                                            default: () => [
                                              parentOptions.value.map((option) =>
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
                          kind.value === 0 &&
                            createVNode(
                              FormField,
                              {
                                control: form.value.control,
                                name: 'collectionNames',
                                render: ({ field }: { field: any }) =>
                                  createVNode(FormItem, null, {
                                    default: () => [
                                      createVNode(FormLabel, null, {
                                        default: () => [
                                          '知识库',
                                          form.value.watch('level') === 2 ? '（至少选择一个）' : '（可选）'
                                        ]
                                      }),
                                      createVNode(FormControl, null, {
                                        default: () => [
                                          createVNode(
                                            KnowledgeBaseMultiSelect,
                                            {
                                              knowledgeBases: componentProps.knowledgeBases,
                                              value: field.value,
                                              onChange: field.onChange
                                            },
                                            null
                                          )
                                        ]
                                      }),
                                      createVNode(FormDescription, null, {
                                        default: () => [
                                          '可选择多个知识库，检索时统一排序，节点 TopK 为总返回上限'
                                        ]
                                      }),
                                      createVNode(FormMessage, null, null)
                                    ]
                                  })
                              },
                              null
                            ),
                          kind.value === 2 &&
                            createVNode(
                              FormField,
                              {
                                control: form.value.control,
                                name: 'mcpToolId',
                                render: ({ field }: { field: any }) =>
                                  createVNode(FormItem, null, {
                                    default: () => [
                                      createVNode(FormLabel, null, {
                                        default: () => ['MCP 工具ID（必填）']
                                      }),
                                      createVNode(FormControl, null, {
                                        default: () => [
                                          createVNode(
                                            Input,
                                            mergeProps(
                                              {
                                                placeholder: '例如：sales_query'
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
                          kind.value === 2 &&
                            createVNode(
                              FormField,
                              {
                                control: form.value.control,
                                name: 'requireConfirm',
                                render: ({ field }: { field: any }) =>
                                  createVNode(FormItem, null, {
                                    default: () => [
                                      createVNode(
                                        'div',
                                        {
                                          class: 'intent-tree-row'
                                        },
                                        [
                                          createVNode(FormControl, null, {
                                            default: () => [
                                              createVNode(
                                                Checkbox,
                                                {
                                                  modelValue: field.value,
                                                  'onUpdate:modelValue': (
                                                    value: boolean | 'indeterminate'
                                                  ) => field.onChange(value === true)
                                                },
                                                null
                                              )
                                            ]
                                          }),
                                          createVNode(
                                            FormLabel,
                                            {
                                              className: 'intent-tree-form-label'
                                            },
                                            {
                                              default: () => ['执行前需要用户确认']
                                            }
                                          )
                                        ]
                                      ),
                                      createVNode(FormDescription, null, {
                                        default: () => [
                                          '勾上之后，助手调用这个工具前会先停下来，把工具名和参数交给用户点头。请假、退款一类会真正改数据的工具建议勾上'
                                        ]
                                      }),
                                      createVNode(FormMessage, null, null)
                                    ]
                                  })
                              },
                              null
                            ),
                          createVNode(
                            'details',
                            {
                              class: 'intent-tree-details',
                              open: true
                            },
                            [
                              createVNode(
                                'summary',
                                {
                                  class: 'intent-tree-summary'
                                },
                                [createTextVNode('描述与示例')]
                              ),
                              createVNode(
                                'div',
                                {
                                  class: 'intent-tree-stack'
                                },
                                [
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
                                                      placeholder: '节点的语义说明与说明场景'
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
                                      name: 'examplesText',
                                      render: ({ field }: { field: any }) =>
                                        createVNode(FormItem, null, {
                                          default: () => [
                                            createVNode(FormLabel, null, {
                                              default: () => ['示例问题']
                                            }),
                                            createVNode(FormControl, null, {
                                              default: () => [
                                                createVNode(
                                                  Textarea,
                                                  mergeProps(
                                                    {
                                                      placeholder: '每行一个示例问题'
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
                              )
                            ]
                          ),
                          kind.value !== 2 &&
                            createVNode(
                              'details',
                              {
                                class: 'intent-tree-details'
                              },
                              [
                                createVNode(
                                  'summary',
                                  {
                                    class: 'intent-tree-summary'
                                  },
                                  [createTextVNode('Prompt 配置')]
                                ),
                                createVNode(
                                  'div',
                                  {
                                    class: 'intent-tree-stack'
                                  },
                                  [
                                    createVNode(
                                      FormField,
                                      {
                                        control: form.value.control,
                                        name: 'promptSnippet',
                                        render: ({ field }: { field: any }) =>
                                          createVNode(FormItem, null, {
                                            default: () => [
                                              createVNode(FormLabel, null, {
                                                default: () => ['短规则片段（可选）']
                                              }),
                                              createVNode(FormControl, null, {
                                                default: () => [
                                                  createVNode(
                                                    Textarea,
                                                    mergeProps(
                                                      {
                                                        rows: 3,
                                                        placeholder:
                                                          '多意图场景下的特定规则，会添加到整体提示词中'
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
                                        name: 'promptTemplate',
                                        render: ({ field }: { field: any }) =>
                                          createVNode(FormItem, null, {
                                            default: () => [
                                              createVNode(FormLabel, null, {
                                                default: () => ['Prompt模板（可选）']
                                              }),
                                              createVNode(FormControl, null, {
                                                default: () => [
                                                  createVNode(
                                                    Textarea,
                                                    mergeProps(
                                                      {
                                                        rows: 4,
                                                        placeholder: '场景用的完整 Prompt 模板'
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
                                )
                              ]
                            ),
                          createVNode(
                            'details',
                            {
                              class: 'intent-tree-details'
                            },
                            [
                              createVNode(
                                'summary',
                                {
                                  class: 'intent-tree-summary'
                                },
                                [createTextVNode('高级设置')]
                              ),
                              createVNode(
                                'div',
                                {
                                  class: 'intent-tree-grid-2'
                                },
                                [
                                  createVNode(
                                    FormField,
                                    {
                                      control: form.value.control,
                                      name: 'topK',
                                      render: ({ field }: { field: any }) =>
                                        createVNode(FormItem, null, {
                                          default: () => [
                                            createVNode(FormLabel, null, {
                                              default: () => ['节点 TopK（可选）']
                                            }),
                                            createVNode(FormControl, null, {
                                              default: () => [
                                                createVNode(
                                                  Input,
                                                  {
                                                    type: 'number',
                                                    min: 1,
                                                    placeholder: '留空则使用全局 TopK',
                                                    value: field.value ?? '',
                                                    onInput: (event: Event) => {
                                                      const nextValue = (event.target as HTMLInputElement)
                                                        .value
                                                      field.onChange(
                                                        nextValue === '' ? undefined : Number(nextValue)
                                                      )
                                                    }
                                                  },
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
                                      name: 'sortOrder',
                                      render: ({ field }: { field: any }) =>
                                        createVNode(FormItem, null, {
                                          default: () => [
                                            createVNode(FormLabel, null, {
                                              default: () => ['排序']
                                            }),
                                            createVNode(FormControl, null, {
                                              default: () => [
                                                createVNode(
                                                  Input,
                                                  {
                                                    type: 'number',
                                                    value: field.value ?? '',
                                                    onInput: (event: Event) => {
                                                      const nextValue = (event.target as HTMLInputElement)
                                                        .value
                                                      field.onChange(
                                                        nextValue === '' ? undefined : Number(nextValue)
                                                      )
                                                    }
                                                  },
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
                                      name: 'enabled',
                                      render: ({ field }: { field: any }) =>
                                        createVNode(
                                          FormItem,
                                          {
                                            className: 'intent-tree-form-item'
                                          },
                                          {
                                            default: () => [
                                              createVNode(
                                                'div',
                                                {
                                                  class: 'intent-tree-row'
                                                },
                                                [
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
                                                  }),
                                                  createVNode(FormLabel, null, {
                                                    default: () => ['启用节点']
                                                  })
                                                ]
                                              ),
                                              createVNode(FormMessage, null, null)
                                            ]
                                          }
                                        )
                                    },
                                    null
                                  )
                                ]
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
                                  default: () => [
                                    saving.value
                                      ? componentProps.mode === 'create'
                                        ? '创建中...'
                                        : '保存中...'
                                      : componentProps.mode === 'create'
                                        ? '创建'
                                        : '保存'
                                  ]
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
    name: 'IntentNodeDialog',
    inheritAttrs: false,
    props: [
      'open',
      'mode',
      'parentNode',
      'node',
      'treeOptions',
      'knowledgeBases',
      'onOpenChange',
      'onCreate',
      'onUpdate'
    ]
  }
)
const route = useRoute()
const tree = shallowRef<IntentNodeTree[]>([]),
  setTree = refSetter(tree)
const loading = shallowRef(true),
  setLoading = refSetter(loading)
const selectedCode = shallowRef<string | null>(null),
  setSelectedCode = refSetter(selectedCode)
const expandedMap = shallowRef<Record<string, boolean>>({}),
  setExpandedMap = refSetter(expandedMap)
const dialogOpen = shallowRef(false),
  setDialogOpen = refSetter(dialogOpen)
const dialogMode = shallowRef<'create' | 'edit'>('create'),
  setDialogMode = refSetter(dialogMode)
const dialogParent = shallowRef<IntentNodeTree | null>(null),
  setDialogParent = refSetter(dialogParent)
const editingNode = shallowRef<IntentNodeTree | null>(null),
  setEditingNode = refSetter(editingNode)
const deleteTarget = shallowRef<IntentNodeTree | null>(null),
  setDeleteTarget = refSetter(deleteTarget)
const knowledgeBases = shallowRef<KnowledgeBase[]>([]),
  setKnowledgeBases = refSetter(knowledgeBases)
const focusIntentCode = computed(
  () =>
    (Array.isArray(route.query.intentCode) ? route.query.intentCode[0] : route.query.intentCode)?.trim() ||
    null
)
const selectedNode = computed(() => findNodeByCode(tree.value, selectedCode.value))
const treeOptions = computed(() => buildTreeOptions(tree.value))
const knowledgeBaseNameMap = computed(
  () => new Map(knowledgeBases.value.map((kb) => [kb.collectionName, kb.name]))
)
const loadTree = async () => {
  setLoading(true)
  try {
    const data = await getIntentTree()
    setTree(data || [])
    setSelectedCode((prev) => {
      if (focusIntentCode.value && findNodeByCode(data || [], focusIntentCode.value)) {
        return focusIntentCode.value
      }
      if (prev && findNodeByCode(data || [], prev)) {
        return prev
      }
      return data?.[0]?.intentCode ?? null
    })
  } catch (error) {
    toast.error(getErrorMessage(error, '加载意图树失败'))
    console.error(error)
  } finally {
    setLoading(false)
  }
}
const loadKnowledgeBases = async () => {
  try {
    const data = await getKnowledgeBases()
    setKnowledgeBases(data)
  } catch (error) {
    console.error(error)
  }
}
const handleRefresh = () => {
  loadTree()
}
const openCreateDialog = (parent?: IntentNodeTree | null) => {
  setDialogMode('create')
  setDialogParent(parent ?? null)
  setEditingNode(null)
  setDialogOpen(true)
}
const openEditDialog = (node: IntentNodeTree) => {
  setDialogMode('edit')
  setEditingNode(node)
  setDialogParent(null)
  setDialogOpen(true)
}
const handleDelete = async () => {
  if (!deleteTarget.value) return
  try {
    await deleteIntentNode(deleteTarget.value.id)
    toast.success('删除成功')
    await loadTree()
  } catch (error) {
    toast.error(getErrorMessage(error, '删除失败'))
    console.error(error)
  } finally {
    setDeleteTarget(null)
  }
}
const handleCreate = async (payload: IntentNodeCreatePayload) => {
  await createIntentNode(payload)
  toast.success('创建成功')
  await loadTree()
}
const handleUpdate = async (id: number, payload: IntentNodeUpdatePayload) => {
  await updateIntentNode(id, payload)
  toast.success('更新成功')
  await loadTree()
}
function toggleNode(code: string, expanded: boolean) {
  setExpandedMap(previous => ({ ...previous, [code]: expanded }))
}

const selectedExamples = computed(() => parseExamples(selectedNode.value?.examples))
mountEffect(() => {
  loadTree()
  loadKnowledgeBases()
})
watchEffectWithCleanup(
  () => {
    if (!focusIntentCode.value) return
    if (findNodeByCode(tree.value, focusIntentCode.value)) {
      setSelectedCode(focusIntentCode.value)
    }
  },
  () => [focusIntentCode.value, tree.value]
)
</script>

<template>
  <div class="admin-page">
    <div class="admin-page-header">
      <div>
        <h1 class="admin-page-title">意图树配置</h1>
        <p class="admin-page-subtitle">配置意图层级、类型和节点关系</p>
      </div>
      <div class="admin-page-actions">
        <Button variant="outline" @click="handleRefresh">
          <RefreshCw class="intent-tree-refresh-cw" />
          刷新
        </Button>
        <Button className="admin-primary-gradient" @click="() => openCreateDialog(null)">
          <Plus class="intent-tree-refresh-cw" />
          新建根节点
        </Button>
      </div>
    </div>
    <div class="intent-tree-grid-3">
      <Card>
        <CardHeader>
          <CardTitle>意图树结构</CardTitle>
          <CardDescription>点击节点查看详情或进行编辑</CardDescription>
        </CardHeader>
        <CardContent className="intent-tree-card-content">
          <template v-if="loading">
            <div class="intent-tree-section">加载中...</div>
          </template>
          <template v-else>
            <template v-if="tree.length === 0">
              <div class="intent-tree-section">暂无节点，请先创建</div>
            </template>
            <template v-else>
              <IntentTreeNode
                v-for="node in tree"
                :key="node.intentCode"
                :node="node"
                :depth="0"
                :selected-code="selectedCode"
                :expanded="expandedMap"
                @select="setSelectedCode"
                @toggle="toggleNode"
              />
            </template>
          </template>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>节点详情</CardTitle>
          <CardDescription>查看并管理当前选择的节点</CardDescription>
        </CardHeader>
        <CardContent>
          <template v-if="!selectedNode">
            <div class="intent-tree-section">请选择左侧节点</div>
          </template>
          <template v-else>
            <div class="intent-tree-form">
              <div class="intent-tree-row-2">
                <div>
                  <div class="intent-tree-row">
                    <h2 class="intent-tree-heading">{{ selectedNode.name }}</h2>
                    <Badge variant="outline">{{ resolveLevelLabel(selectedNode.level) }}</Badge>
                    <Badge :variant="resolveKindBadge(selectedNode.kind)">{{
                      resolveKindLabel(selectedNode.kind)
                    }}</Badge>
                    <Badge :variant="selectedNode.enabled === 0 ? 'secondary' : 'default'">{{
                      selectedNode.enabled === 0 ? '停用' : '启用'
                    }}</Badge>
                  </div>
                  <p class="intent-tree-text">{{ selectedNode.intentCode }}</p>
                </div>
                <div class="intent-tree-stack-2">
                  <Button size="sm" @click="() => openCreateDialog(selectedNode)">
                    <Plus class="intent-tree-refresh-cw" />
                    新建子节点
                  </Button>
                  <Button size="sm" variant="outline" @click="openEditDialog(selectedNode)">
                    <Pencil class="intent-tree-refresh-cw" />
                    编辑节点
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="intent-tree-button"
                    @click="() => setDeleteTarget(selectedNode)"
                  >
                    <Trash2 class="intent-tree-refresh-cw" />
                    删除节点
                  </Button>
                </div>
              </div>
              <div class="intent-tree-stack-3">
                <div class="intent-tree-section-2">
                  <span class="intent-tree-label">父节点</span>
                  <span>{{ selectedNode.parentCode || 'ROOT' }}</span>
                </div>
                <div class="intent-tree-section-2">
                  <span class="intent-tree-label">排序</span>
                  <span>{{ selectedNode.sortOrder ?? 0 }}</span>
                </div>
                <div class="intent-tree-row-2">
                  <span class="intent-tree-label-2">知识库</span>
                  <template v-if="resolveCollections(selectedNode).length === 0">
                    <span class="intent-tree-label">-</span>
                  </template>
                  <template v-else>
                    <div class="intent-tree-row-3">
                      <Badge
                        v-for="collectionName in resolveCollections(selectedNode)"
                        :key="collectionName"
                        variant="secondary"
                        className="intent-tree-badge"
                        :title="collectionName"
                        >{{ knowledgeBaseNameMap.get(collectionName) || collectionName }}</Badge
                      >
                    </div>
                  </template>
                </div>
                <div class="intent-tree-section-2">
                  <span class="intent-tree-label">节点 TopK</span>
                  <span>{{ selectedNode.topK ?? '默认（全局）' }}</span>
                </div>
              </div>
              <div>
                <p class="intent-tree-text-2">描述</p>
                <p class="intent-tree-text-3">{{
                  selectedNode.description || '暂无描述'
                }}</p>
              </div>
              <div>
                <p class="intent-tree-text-2">示例问题</p>
                <div class="intent-tree-row-4">
                  <span v-if="selectedExamples.length === 0" class="intent-tree-label-3">暂无示例</span>
                  <Badge v-for="example in selectedExamples" :key="example" variant="secondary">{{ example }}</Badge>
                </div>
              </div>
            </div>
          </template>
        </CardContent>
      </Card>
    </div>
    <IntentNodeDialog
      :open="dialogOpen"
      :mode="dialogMode"
      :parentNode="dialogParent"
      :node="editingNode"
      :knowledgeBases="knowledgeBases"
      :treeOptions="treeOptions"
      @openChange="setDialogOpen"
      @create="handleCreate"
      @update="handleUpdate"
    />
    <AlertDialog
      :open="Boolean(deleteTarget)"
      :onUpdate:open="(open: boolean) => (!open ? setDeleteTarget(null) : null)"
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>确认删除节点？</AlertDialogTitle>
          <AlertDialogDescription
            >节点 [{{ deleteTarget?.name }}] 将被永久删除，无法恢复。</AlertDialogDescription
          >
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction @click="handleDelete" className="intent-tree-alert-dialog-action"
            >删除</AlertDialogAction
          >
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

<style scoped>
:global(.intent-tree-dialog-content) {
  max-height: 85vh;
  overflow-y: auto;
}

:global(.intent-tree-form > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:global(.intent-tree-grid) {
  display: grid;
  gap: 1rem;
}

:global(.intent-tree-row) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:global(.intent-tree-form-label) {
  margin: 0px !important;
}

:global(.intent-tree-details) {
  border-radius: 0.5rem;
  border-width: 1px;
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
}

:global(.intent-tree-summary) {
  cursor: pointer;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  color: hsl(var(--foreground));
}

:global(.intent-tree-stack) {
  margin-top: 0.75rem;
}

:global(.intent-tree-stack > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:global(.intent-tree-grid-2) {
  margin-top: 0.75rem;
  display: grid;
  gap: 1rem;
}

:global(.intent-tree-form-item) {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

:where(.intent-tree-refresh-cw):is(.intent-tree-refresh-cw) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.intent-tree-grid-3):is(.intent-tree-grid-3) {
  display: grid;
  gap: 1.5rem;
}

:where(.intent-tree-card-content):is(.intent-tree-card-content) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:where(.intent-tree-section):is(.intent-tree-section) {
  padding-top: 2.5rem;
  padding-bottom: 2.5rem;
  text-align: center;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.intent-tree-row-2):is(.intent-tree-row-2) {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

:where(.intent-tree-heading):is(.intent-tree-heading) {
  font-size: 1.125rem;
  line-height: 1.75rem;
  font-weight: 600;
  color: hsl(var(--foreground));
}

:where(.intent-tree-text):is(.intent-tree-text) {
  margin-top: 0.25rem;
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.intent-tree-stack-2):is(.intent-tree-stack-2) {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

:where(.intent-tree-button):is(.intent-tree-button) {
  color: hsl(var(--destructive));
}

:where(.intent-tree-button):is(.intent-tree-button):hover {
  color: hsl(var(--destructive));
}

:where(.intent-tree-stack-3):is(.intent-tree-stack-3) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:where(.intent-tree-stack-3):is(.intent-tree-stack-3) {
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:where(.intent-tree-section-2):is(.intent-tree-section-2) {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

:where(.intent-tree-label):is(.intent-tree-label) {
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.intent-tree-label-2):is(.intent-tree-label-2) {
  flex-shrink: 0;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.intent-tree-row-3):is(.intent-tree-row-3) {
  display: flex;
  max-width: 75%;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.25rem;
}

:where(.intent-tree-badge):is(.intent-tree-badge) {
  max-width: 12rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 400;
}

:where(.intent-tree-text-2):is(.intent-tree-text-2) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
}

:where(.intent-tree-text-3):is(.intent-tree-text-3) {
  margin-top: 0.25rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.intent-tree-row-4):is(.intent-tree-row-4) {
  margin-top: 0.5rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

:where(.intent-tree-label-3):is(.intent-tree-label-3) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.intent-tree-alert-dialog-action):is(.intent-tree-alert-dialog-action) {
  background-color: hsl(var(--destructive));
  color: hsl(var(--destructive-foreground));
}

@media (min-width: 640px) {
  :global(.intent-tree-dialog-content) {
    max-width: 640px;
  }
}

@media (min-width: 768px) {
  :global(.intent-tree-grid) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 768px) {
  :global(.intent-tree-grid-2) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  :where(.intent-tree-grid-3):is(.intent-tree-grid-3) {
    grid-template-columns: minmax(0,1.2fr) minmax(0,1fr);
  }
}
</style>
