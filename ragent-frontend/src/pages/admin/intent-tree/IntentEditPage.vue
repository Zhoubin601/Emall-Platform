<script setup lang="ts">
defineOptions({
  name: 'IntentEditPage',
  inheritAttrs: false
})
import { computed, shallowRef } from 'vue'
import { refSetter, mountEffect, watchEffectWithCleanup } from '@/composables/component'
import { useRoute, useRouter } from 'vue-router'
import { useForm, zodResolver } from '@/composables/useForm'
import * as z from 'zod'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button.vue'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.vue'
import { Checkbox } from '@/components/ui/checkbox.vue'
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
  getIntentTree,
  updateIntentNode,
  type IntentNodeTree,
  type IntentNodeUpdatePayload
} from '@/services/intentTreeService'
import type { KnowledgeBase } from '@/services/knowledgeService'
import { getKnowledgeBases } from '@/services/knowledgeService'
import { getErrorMessage } from '@/utils/error'
import KnowledgeBaseMultiSelect from './KnowledgeBaseMultiSelect.vue'
const ROOT_PARENT = '__ROOT__'
const LEVEL_OPTIONS = [
  {
    value: 0,
    label: 'DOMAIN',
    description: '顶层领域'
  },
  {
    value: 1,
    label: 'CATEGORY',
    description: '业务分类'
  },
  {
    value: 2,
    label: 'TOPIC',
    description: '具体主题'
  }
]
const KIND_OPTIONS = [
  {
    value: 0,
    label: 'KB',
    description: '知识库检索'
  },
  {
    value: 1,
    label: 'SYSTEM',
    description: '系统交互'
  },
  {
    value: 2,
    label: 'MCP',
    description: '工具调用'
  }
]
const formSchema = z.object({
  name: z.string().min(1, '请输入节点名称').max(50, '名称不能超过50个字符'),
  intentCode: z.string().min(1, '意图标识不能为空'),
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
type FlatIntentNode = {
  id: number
  intentCode: string
  name: string
  level: number
  kind: number
  parentCode?: string | null
  description?: string | null
  examples?: string | null
  collectionName?: string | null
  collectionNames?: string[] | null
  mcpToolId?: string | null
  requireConfirm: number
  topK?: number | null
  enabled: number
  sortOrder: number
  promptSnippet?: string | null
  promptTemplate?: string | null
  pathText: string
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
const flattenIntentTree = (nodes: IntentNodeTree[], parentPath: string[] = []): FlatIntentNode[] => {
  const result: FlatIntentNode[] = []
  nodes.forEach((node) => {
    const currentPath = [...parentPath, node.name]
    const children = node.children || []
    result.push({
      id: node.id,
      intentCode: node.intentCode,
      name: node.name,
      level: node.level ?? 0,
      kind: node.kind ?? 0,
      parentCode: node.parentCode,
      description: node.description,
      examples: node.examples,
      collectionName: node.collectionName,
      collectionNames: node.collectionNames,
      mcpToolId: node.mcpToolId,
      requireConfirm: node.requireConfirm === 1 ? 1 : 0,
      topK: node.topK,
      enabled: node.enabled === 0 ? 0 : 1,
      sortOrder: node.sortOrder ?? 0,
      promptSnippet: node.promptSnippet,
      promptTemplate: node.promptTemplate,
      pathText: currentPath.join(' > ')
    })
    result.push(...flattenIntentTree(children, currentPath))
  })
  return result
}
const emptyDefaults: FormValues = {
  name: '',
  intentCode: '',
  level: 0,
  kind: 0,
  parentCode: ROOT_PARENT,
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
const router = useRouter()
const route = useRoute()
const intentId = computed(() => route.params.id as string | undefined)
const tree = shallowRef<IntentNodeTree[]>([]),
  setTree = refSetter(tree)
const knowledgeBases = shallowRef<KnowledgeBase[]>([]),
  setKnowledgeBases = refSetter(knowledgeBases)
const loading = shallowRef(true),
  setLoading = refSetter(loading)
const saving = shallowRef(false),
  setSaving = refSetter(saving)
const returnTo = computed(() => {
  const from = (Array.isArray(route.query.from) ? route.query.from[0] : route.query.from) || ''
  if (from.startsWith('/admin/')) {
    return from
  }
  return '/admin/intent-list'
})
const rows = computed(() => flattenIntentTree(tree.value))
const currentNode = computed(() => {
  if (!intentId.value) return null
  return rows.value.find((row) => String(row.id) === intentId.value) || null
})
const excludedCodes = computed(() => {
  if (!currentNode.value) return new Set<string>()
  const childrenMap = new Map<string, string[]>()
  rows.value.forEach((row) => {
    if (!row.parentCode) return
    const next = childrenMap.get(row.parentCode) || []
    next.push(row.intentCode)
    childrenMap.set(row.parentCode, next)
  })
  const excluded = new Set<string>([currentNode.value.intentCode])
  const stack = [currentNode.value.intentCode]
  while (stack.length > 0) {
    const code = stack.pop()
    if (!code) continue
    const children = childrenMap.get(code) || []
    children.forEach((childCode) => {
      if (!excluded.has(childCode)) {
        excluded.add(childCode)
        stack.push(childCode)
      }
    })
  }
  return excluded
})
const parentOptions = computed(() => {
  return [
    {
      value: ROOT_PARENT,
      label: 'ROOT'
    },
    ...rows.value
      .filter((row) => !excludedCodes.value.has(row.intentCode))
      .map((row) => ({
        value: row.intentCode,
        label: row.pathText
      }))
  ]
})
const resolvedDefaults = computed<FormValues>(() => {
  if (!currentNode.value) return emptyDefaults
  return {
    name: currentNode.value.name || '',
    intentCode: currentNode.value.intentCode || '',
    level: currentNode.value.level ?? 0,
    kind: currentNode.value.kind ?? 0,
    parentCode: currentNode.value.parentCode || ROOT_PARENT,
    collectionNames: currentNode.value.collectionNames?.length
      ? currentNode.value.collectionNames
      : currentNode.value.collectionName
        ? [currentNode.value.collectionName]
        : [],
    mcpToolId: currentNode.value.mcpToolId || '',
    requireConfirm: currentNode.value.requireConfirm === 1,
    description: currentNode.value.description || '',
    examplesText: parseExamples(currentNode.value.examples).join('\n'),
    topK: currentNode.value.topK ?? undefined,
    sortOrder: currentNode.value.sortOrder ?? 0,
    enabled: currentNode.value.enabled !== 0,
    promptSnippet: currentNode.value.promptSnippet || '',
    promptTemplate: currentNode.value.promptTemplate || ''
  }
})
const form = useForm<FormValues>({
  resolver: zodResolver(formSchema),
  defaultValues: emptyDefaults
})
const kind = computed(() => form.watch('kind'))
const handleSubmit = async (values: FormValues) => {
  if (!currentNode.value) return
  if (values.kind === 0 && values.level === 2 && values.collectionNames.length === 0) {
    form.setError('collectionNames', {
      message: 'TOPIC 节点请至少选择一个知识库'
    })
    return
  }
  if (values.kind === 2 && !values.mcpToolId?.trim()) {
    form.setError('mcpToolId', {
      message: 'MCP节点必须填写工具ID'
    })
    return
  }
  const parentCode = values.parentCode === ROOT_PARENT ? null : values.parentCode || null
  const examples = values.examplesText
    ? values.examplesText
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean)
    : []
  const payload: IntentNodeUpdatePayload = {
    name: values.name.trim(),
    level: values.level,
    parentCode,
    description: values.description?.trim() || '',
    examples,
    collectionNames: values.kind === 0 ? values.collectionNames : [],
    mcpToolId: values.kind === 2 ? values.mcpToolId?.trim() || '' : '',
    // 非 MCP 节点回落 0，与后端 normalizeRequireConfirm 同口径，避免改类型后残留
    requireConfirm: values.kind === 2 && values.requireConfirm ? 1 : 0,
    kind: values.kind,
    topK: values.topK ?? undefined,
    sortOrder: values.sortOrder ?? 0,
    enabled: values.enabled ? 1 : 0,
    promptSnippet: values.kind === 2 ? undefined : values.promptSnippet?.trim() || '',
    promptTemplate: values.kind === 2 ? undefined : values.promptTemplate?.trim() || ''
  }
  try {
    setSaving(true)
    await updateIntentNode(currentNode.value.id, payload)
    toast.success('更新成功')
    void router.push(returnTo.value)
  } catch (error) {
    toast.error(getErrorMessage(error, '更新失败'))
    console.error(error)
  } finally {
    setSaving(false)
  }
}
const submitForm = form.handleSubmit(handleSubmit)

mountEffect(() => {
  const loadTree = async () => {
    try {
      setLoading(true)
      const [treeData, knowledgeBaseData] = await Promise.all([getIntentTree(), getKnowledgeBases()])
      setTree(treeData || [])
      setKnowledgeBases(knowledgeBaseData || [])
    } catch (error) {
      toast.error(getErrorMessage(error, '加载意图节点失败'))
      console.error(error)
    } finally {
      setLoading(false)
    }
  }
  loadTree()
})
watchEffectWithCleanup(
  () => {
    form.reset(resolvedDefaults.value)
  },
  () => [resolvedDefaults.value, form]
)
function updateOptionalNumber(field: { onChange: (value: unknown) => void }, event: Event) {
  const value = (event.target as HTMLInputElement).value
  field.onChange(value === '' ? undefined : Number(value))
}

function backToList() {
  void router.push(returnTo.value)
}
</script>

<template>
  <template v-if="loading">
    <div class="admin-page">
      <Card>
        <CardContent className="intent-edit-card-content">加载中...</CardContent>
      </Card>
    </div>
  </template>
  <template v-else-if="!currentNode">
    <div class="admin-page">
      <Card>
        <CardContent className="intent-edit-card-content-2">
          <p class="intent-edit-text">未找到对应意图节点</p>
          <Button variant="outline" @click="backToList">返回意图列表</Button>
        </CardContent>
      </Card>
    </div>
  </template>
  <template v-else>
    <div class="admin-page">
      <div class="admin-page-header">
        <div>
          <h1 class="admin-page-title">编辑意图节点</h1>
          <p class="admin-page-subtitle">{{ currentNode.name }}（{{ currentNode.intentCode }}）</p>
        </div>
        <div class="admin-page-actions">
          <Button variant="outline" @click="backToList">返回意图列表</Button>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>节点配置</CardTitle>
          <CardDescription>修改节点基础信息、Prompt与高级参数</CardDescription>
        </CardHeader>
        <CardContent>
          <Form v-bind="form">
            <form class="intent-edit-form" @submit="submitForm">
              <div class="intent-edit-grid">
                <FormField :control="form.control" name="name" v-slot="{ field }">
                  <FormItem>
                    <FormLabel>节点名称</FormLabel>
                    <FormControl>
                      <Input placeholder="例如：OA系统" v-bind="field" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                </FormField>
                <FormField :control="form.control" name="intentCode" v-slot="{ field }">
                  <FormItem>
                    <FormLabel>意图标识</FormLabel>
                    <FormControl>
                      <Input v-bind="field" :disabled="true" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                </FormField>
              </div>
              <div class="intent-edit-grid">
                <FormField :control="form.control" name="level" v-slot="{ field }">
                  <FormItem>
                    <FormLabel>层级</FormLabel>
                    <Select
                      :modelValue="String(field.value)"
                      :onUpdate:modelValue="(value: string) => field.onChange(Number(value))"
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="选择层级" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem
                          v-for="option in LEVEL_OPTIONS"
                          :key="option.value"
                          :value="String(option.value)"
                          >{{ option.label }}{{ ' - ' }}{{ option.description }}</SelectItem
                        >
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                </FormField>
                <FormField :control="form.control" name="kind" v-slot="{ field }">
                  <FormItem>
                    <FormLabel>类型</FormLabel>
                    <Select
                      :modelValue="String(field.value)"
                      :onUpdate:modelValue="(value: string) => field.onChange(Number(value))"
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="选择类型" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem
                          v-for="option in KIND_OPTIONS"
                          :key="option.value"
                          :value="String(option.value)"
                          >{{ option.label }}{{ ' - ' }}{{ option.description }}</SelectItem
                        >
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                </FormField>
              </div>
              <FormField :control="form.control" name="parentCode" v-slot="{ field }">
                <FormItem>
                  <FormLabel>父节点</FormLabel>
                  <Select :modelValue="field.value || ROOT_PARENT" @update:modelValue="field.onChange">
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="选择父节点" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem
                        v-for="option in parentOptions"
                        :key="option.value"
                        :value="option.value"
                        >{{ option.label }}</SelectItem
                      >
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              </FormField>
              <template v-if="kind === 0">
                <FormField :control="form.control" name="collectionNames" v-slot="{ field }">
                  <FormItem>
                    <FormLabel
                      >知识库{{ form.watch('level') === 2 ? '（至少选择一个）' : '（可选）' }}</FormLabel
                    >
                    <FormControl>
                      <KnowledgeBaseMultiSelect
                        :knowledgeBases="knowledgeBases"
                        :value="field.value"
                        @change="field.onChange"
                      />
                    </FormControl>
                    <FormDescription
                      >可选择多个知识库，检索时统一排序，节点 TopK 为总返回上限</FormDescription
                    >
                    <FormMessage />
                  </FormItem>
                </FormField>
              </template>
              <template v-if="kind === 2">
                <FormField :control="form.control" name="mcpToolId" v-slot="{ field }">
                  <FormItem>
                    <FormLabel>MCP 工具ID（必填）</FormLabel>
                    <FormControl>
                      <Input placeholder="例如：sales_query" v-bind="field" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                </FormField>
              </template>
              <template v-if="kind === 2">
                <FormField :control="form.control" name="requireConfirm" v-slot="{ field }">
                  <FormItem>
                    <div class="intent-edit-row">
                      <FormControl>
                        <Checkbox
                          :modelValue="field.value"
                          @update:model-value="field.onChange($event === true)"
                        />
                      </FormControl>
                      <FormLabel className="intent-edit-form-label">执行前需要用户确认</FormLabel>
                    </div>
                    <FormDescription
                      >勾上之后，助手调用这个工具前会先停下来，把工具名和参数交给用户点头。请假、退款一类会真正改数据的工具建议勾上</FormDescription
                    >
                    <FormMessage />
                  </FormItem>
                </FormField>
              </template>
              <details class="intent-edit-details" :open="true">
                <summary class="intent-edit-summary">描述与示例</summary>
                <div class="intent-edit-stack">
                  <FormField :control="form.control" name="description" v-slot="{ field }">
                    <FormItem>
                      <FormLabel>描述</FormLabel>
                      <FormControl>
                        <Textarea placeholder="节点语义说明与适用场景" v-bind="field" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  <FormField :control="form.control" name="examplesText" v-slot="{ field }">
                    <FormItem>
                      <FormLabel>示例问题</FormLabel>
                      <FormControl>
                        <Textarea placeholder="每行一个示例问题" v-bind="field" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                </div>
              </details>
              <template v-if="kind !== 2">
                <details class="intent-edit-details">
                  <summary class="intent-edit-summary">Prompt 配置</summary>
                  <div class="intent-edit-stack">
                    <FormField :control="form.control" name="promptSnippet" v-slot="{ field }">
                      <FormItem>
                        <FormLabel>短规则片段（可选）</FormLabel>
                        <FormControl>
                          <Textarea :rows="3" placeholder="多意图场景下的规则补充" v-bind="field" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    </FormField>
                    <FormField :control="form.control" name="promptTemplate" v-slot="{ field }">
                      <FormItem>
                        <FormLabel>Prompt 模板（可选）</FormLabel>
                        <FormControl>
                          <Textarea :rows="4" placeholder="场景专属完整提示词模板" v-bind="field" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    </FormField>
                  </div>
                </details>
              </template>
              <details class="intent-edit-details">
                <summary class="intent-edit-summary">高级设置</summary>
                <div class="intent-edit-grid-2">
                  <FormField :control="form.control" name="topK" v-slot="{ field }">
                    <FormItem>
                      <FormLabel>节点 TopK（可选）</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          :min="1"
                          placeholder="留空则使用全局 TopK"
                          :value="field.value ?? ''"
                          @input="updateOptionalNumber(field, $event)"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  <FormField :control="form.control" name="sortOrder" v-slot="{ field }">
                    <FormItem>
                      <FormLabel>排序</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          :value="field.value ?? ''"
                          @input="updateOptionalNumber(field, $event)"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                  <FormField :control="form.control" name="enabled" v-slot="{ field }">
                    <FormItem className="intent-edit-form-item">
                      <div class="intent-edit-row">
                        <FormControl>
                          <Checkbox
                            :modelValue="field.value"
                            @update:model-value="field.onChange($event === true)"
                          />
                        </FormControl>
                        <FormLabel className="intent-edit-form-label">节点启用</FormLabel>
                      </div>
                      <FormMessage />
                    </FormItem>
                  </FormField>
                </div>
              </details>
              <div class="intent-edit-row-2">
                <Button
                  type="button"
                  variant="outline"
                  @click="backToList"
                  :disabled="saving"
                  >取消</Button
                >
                <Button type="submit" className="admin-primary-gradient" :disabled="saving">{{
                  saving ? '保存中...' : '保存修改'
                }}</Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  </template>
</template>

<style scoped>
:where(.intent-edit-card-content):is(.intent-edit-card-content) {
  padding-top: 3rem;
  padding-bottom: 3rem;
  text-align: center;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.intent-edit-card-content-2):is(.intent-edit-card-content-2) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.75rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.75rem * var(--tw-space-y-reverse));
}

:where(.intent-edit-card-content-2):is(.intent-edit-card-content-2) {
  padding-top: 3rem;
  padding-bottom: 3rem;
  text-align: center;
}

:where(.intent-edit-text):is(.intent-edit-text) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.intent-edit-form):is(.intent-edit-form) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:where(.intent-edit-grid):is(.intent-edit-grid) {
  display: grid;
  gap: 1rem;
}

:where(.intent-edit-row):is(.intent-edit-row) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.intent-edit-form-label):is(.intent-edit-form-label) {
  margin: 0px !important;
}

:where(.intent-edit-details):is(.intent-edit-details) {
  border-radius: 0.5rem;
  border-width: 1px;
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
}

:where(.intent-edit-summary):is(.intent-edit-summary) {
  cursor: pointer;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  color: hsl(var(--foreground));
}

:where(.intent-edit-stack):is(.intent-edit-stack) {
  margin-top: 0.75rem;
}

:where(.intent-edit-stack):is(.intent-edit-stack) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:where(.intent-edit-grid-2):is(.intent-edit-grid-2) {
  margin-top: 0.75rem;
  display: grid;
  gap: 1rem;
}

:where(.intent-edit-form-item):is(.intent-edit-form-item) {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

:where(.intent-edit-row-2):is(.intent-edit-row-2) {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  padding-top: 0.5rem;
}

@media (min-width: 768px) {
  :where(.intent-edit-grid):is(.intent-edit-grid) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 768px) {
  :where(.intent-edit-grid-2):is(.intent-edit-grid-2) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
