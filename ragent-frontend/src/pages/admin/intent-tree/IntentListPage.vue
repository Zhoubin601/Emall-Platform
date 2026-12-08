<script setup lang="ts">
import { refSetter, mountEffect, watchEffectWithCleanup } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { GitBranch, Pencil, RefreshCw, Search, X } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { Badge } from '@/components/ui/badge.vue'
import { Button } from '@/components/ui/button.vue'
import { Card, CardContent } from '@/components/ui/card.vue'
import { Checkbox } from '@/components/ui/checkbox.vue'
import { Input } from '@/components/ui/input.vue'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select.vue'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from '@/components/ui/alert-dialog.vue'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table.vue'
import { cn } from '@/lib/utils'
import {
  batchDeleteIntentNodes,
  batchDisableIntentNodes,
  batchEnableIntentNodes,
  getIntentTree,
  type IntentNodeTree
} from '@/services/intentTreeService'
import { getKnowledgeBases } from '@/services/knowledgeService'
import { getErrorMessage } from '@/utils/error'
const ALL_VALUE = '__ALL__'
const ROOT_VALUE = '__ROOT__'
const PAGE_SIZE_OPTIONS = [10, 20, 50]
const LEVEL_OPTIONS = [
  {
    value: 0,
    label: 'DOMAIN'
  },
  {
    value: 1,
    label: 'CATEGORY'
  },
  {
    value: 2,
    label: 'TOPIC'
  }
]
const KIND_OPTIONS = [
  {
    value: 0,
    label: 'KB'
  },
  {
    value: 1,
    label: 'SYSTEM'
  },
  {
    value: 2,
    label: 'MCP'
  }
]
const FILTER_SELECT_TRIGGER_CLASS =
  'intent-list-appearance'
const FILTER_INPUT_CLASS =
  'intent-list-appearance-2'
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
  topK?: number | null
  enabled: number
  sortOrder: number
  depth: number
  pathText: string
  pathNames: string[]
  pathCodes: string[]
  childCount: number
  exampleCount: number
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
const flattenIntentTree = (
  nodes: IntentNodeTree[],
  parentNames: string[] = [],
  parentCodes: string[] = []
): FlatIntentNode[] => {
  const result: FlatIntentNode[] = []
  nodes.forEach((node) => {
    const currentNames = [...parentNames, node.name]
    const currentCodes = [...parentCodes, node.intentCode]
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
      topK: node.topK,
      enabled: node.enabled === 0 ? 0 : 1,
      sortOrder: node.sortOrder ?? 0,
      depth: Math.max(currentNames.length - 1, 0),
      pathText: currentNames.join(' > '),
      pathNames: currentNames,
      pathCodes: currentCodes,
      childCount: children.length,
      exampleCount: parseExamples(node.examples).length
    })
    result.push(...flattenIntentTree(children, currentNames, currentCodes))
  })
  return result
}
const resolveLevelLabel = (value: number) =>
  LEVEL_OPTIONS.find((option) => option.value === value)?.label ?? 'UNKNOWN'
const resolveKindLabel = (value: number) =>
  KIND_OPTIONS.find((option) => option.value === value)?.label ?? 'UNKNOWN'
const resolveKindBadge = (value: number) => {
  const label = resolveKindLabel(value)
  if (label === 'MCP') return 'default'
  if (label === 'SYSTEM') return 'secondary'
  return 'outline'
}
const resolveLevelBadgeClass = (value: number) => {
  if (value === 0) return 'intent-list-resolve-level-badge'
  if (value === 1) return 'intent-list-resolve-level-badge-2'
  if (value === 2) return 'intent-list-resolve-level-badge-3'
  return 'intent-list-resolve-level-badge-4'
}
const route = useRoute()
const router = useRouter()
const tree = shallowRef<IntentNodeTree[]>([]),
  setTree = refSetter(tree)
const loading = shallowRef(true),
  setLoading = refSetter(loading)
const levelFilter = shallowRef(ALL_VALUE),
  setLevelFilter = refSetter(levelFilter)
const kindFilter = shallowRef(ALL_VALUE),
  setKindFilter = refSetter(kindFilter)
const statusFilter = shallowRef(ALL_VALUE),
  setStatusFilter = refSetter(statusFilter)
const parentFilter = shallowRef(ALL_VALUE),
  setParentFilter = refSetter(parentFilter)
const keyword = shallowRef(''),
  setKeyword = refSetter(keyword)
const pageNo = shallowRef(1),
  setPageNo = refSetter(pageNo)
const pageSize = shallowRef(PAGE_SIZE_OPTIONS[0]),
  setPageSize = refSetter(pageSize)
const selectedIds = shallowRef<number[]>([]),
  setSelectedIds = refSetter(selectedIds)
const batchSubmitting = shallowRef<null | 'enable' | 'disable' | 'delete'>(null),
  setBatchSubmitting = refSetter(batchSubmitting)
const knowledgeBaseNameMap = shallowRef<Map<string, string>>(new Map()),
  setKnowledgeBaseNameMap = refSetter(knowledgeBaseNameMap)
const loadIntentTree = async () => {
  try {
    setLoading(true)
    const data = await getIntentTree()
    setTree(data || [])
  } catch (error) {
    toast.error(getErrorMessage(error, '加载意图列表失败'))
    console.error(error)
  } finally {
    setLoading(false)
  }
}
const rows = computed(() => flattenIntentTree(tree.value))
const parentOptions = computed(() => {
  return [
    {
      value: ALL_VALUE,
      label: '全部父节点'
    },
    {
      value: ROOT_VALUE,
      label: 'ROOT（根节点）'
    },
    ...rows.value.map((row) => ({
      value: row.intentCode,
      label: row.pathText
    }))
  ]
})
const filteredRows = computed(() => {
  const normalizedKeyword = keyword.value.trim().toLowerCase()
  return rows.value.filter((row) => {
    if (normalizedKeyword) {
      const searchable = [row.name, row.intentCode, String(row.id), row.pathText]
        .join(' ')
        .toLowerCase()
      if (!searchable.includes(normalizedKeyword)) {
        return false
      }
    }
    if (levelFilter.value !== ALL_VALUE && row.level !== Number(levelFilter.value)) {
      return false
    }
    if (kindFilter.value !== ALL_VALUE && row.kind !== Number(kindFilter.value)) {
      return false
    }
    if (statusFilter.value === 'enabled' && row.enabled === 0) {
      return false
    }
    if (statusFilter.value === 'disabled' && row.enabled !== 0) {
      return false
    }
    if (parentFilter.value !== ALL_VALUE) {
      if (parentFilter.value === ROOT_VALUE) {
        if (row.parentCode) {
          return false
        }
      } else if (row.parentCode !== parentFilter.value) {
        return false
      }
    }
    return true
  })
})
const total = computed(() => filteredRows.value.length)
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)))
const currentPage = computed(() => Math.min(pageNo.value, totalPages.value))
const startIndex = computed(() => (currentPage.value - 1) * pageSize.value)
const pageRows = computed(() =>
  filteredRows.value.slice(startIndex.value, startIndex.value + pageSize.value)
)
const selectedIdSet = computed(() => new Set(selectedIds.value))
const selectedRows = computed(() => rows.value.filter((row) => selectedIdSet.value.has(row.id)))
const pageRowIds = computed(() => pageRows.value.map((row) => row.id))
const allPageSelected = computed(
  () => pageRowIds.value.length > 0 && pageRowIds.value.every((id) => selectedIdSet.value.has(id))
)
const somePageSelected = computed(
  () => !allPageSelected.value && pageRowIds.value.some((id) => selectedIdSet.value.has(id))
)
const handleResetFilters = () => {
  setKeyword('')
  setLevelFilter(ALL_VALUE)
  setKindFilter(ALL_VALUE)
  setStatusFilter(ALL_VALUE)
  setParentFilter(ALL_VALUE)
  setPageNo(1)
}
const toggleRowSelect = (id: number, checked: boolean) => {
  setSelectedIds((prev) => {
    if (checked) {
      if (prev.includes(id)) return prev
      return [...prev, id]
    }
    return prev.filter((item) => item !== id)
  })
}
const togglePageSelect = (checked: boolean) => {
  setSelectedIds((prev) => {
    if (checked) {
      const next = new Set(prev)
      pageRowIds.value.forEach((id) => next.add(id))
      return Array.from(next)
    }
    const pageIdSet = new Set(pageRowIds.value)
    return prev.filter((id) => !pageIdSet.has(id))
  })
}
const runBatchUpdateEnabled = async (enabled: 0 | 1) => {
  if (selectedRows.value.length === 0 || batchSubmitting.value) return
  setBatchSubmitting(enabled === 1 ? 'enable' : 'disable')
  try {
    const targetIds = selectedRows.value.map((row) => row.id)
    if (enabled === 1) {
      await batchEnableIntentNodes(targetIds)
    } else {
      await batchDisableIntentNodes(targetIds)
    }
    toast.success(`已${enabled === 1 ? '启用' : '禁用'} ${targetIds.length} 项`)
    await loadIntentTree()
    setSelectedIds([])
  } catch (error) {
    toast.error(getErrorMessage(error, '批量更新失败'))
    console.error(error)
  } finally {
    setBatchSubmitting(null)
  }
}
const runBatchDelete = async () => {
  if (selectedRows.value.length === 0 || batchSubmitting.value) return
  setBatchSubmitting('delete')
  try {
    const targetIds = selectedRows.value.map((row) => row.id)
    await batchDeleteIntentNodes(targetIds)
    toast.success(`已删除 ${targetIds.length} 项`)
    await loadIntentTree()
    setSelectedIds([])
  } catch (error) {
    toast.error(getErrorMessage(error, '批量删除失败'))
    console.error(error)
  } finally {
    setBatchSubmitting(null)
  }
}
const resolveCollections = (row: FlatIntentNode) =>
  row.collectionNames?.length ? row.collectionNames : row.collectionName ? [row.collectionName] : []
const resolveResourceText = (row: FlatIntentNode) => {
  if (row.kind === 0) {
    return (
      resolveCollections(row)
        .map((collectionName) => knowledgeBaseNameMap.value.get(collectionName) || collectionName)
        .join('、') || '-'
    )
  }
  if (row.kind === 2) {
    return row.mcpToolId || '-'
  }
  return '系统策略'
}
const rangeStart = computed(() => (total.value === 0 ? 0 : startIndex.value + 1))
const rangeEnd = computed(() =>
  total.value === 0 ? 0 : Math.min(startIndex.value + pageRows.value.length, total.value)
)
const isBatchDisabled = computed(() => Boolean(batchSubmitting.value))
const showPagination = computed(() => !loading.value && total.value > 0)
mountEffect(() => {
  loadIntentTree()
  getKnowledgeBases()
    .then((data) =>
      setKnowledgeBaseNameMap(new Map(data.map((kb) => [kb.collectionName, kb.name])))
    )
    .catch((error) => console.error(error))
})
watchEffectWithCleanup(
  () => {
    if (pageNo.value !== currentPage.value) {
      setPageNo(currentPage.value)
    }
  },
  () => [currentPage.value, pageNo.value]
)
watchEffectWithCleanup(
  () => {
    setSelectedIds((prev) => prev.filter((id) => rows.value.some((row) => row.id === id)))
  },
  () => [rows.value]
)
</script>

<template>
  <div class="admin-page">
    <div class="admin-page-header">
      <div>
        <h1 class="admin-page-title">意图列表</h1>
        <p class="admin-page-subtitle">支持多维筛选、分页查看和快速定位到意图树节点</p>
      </div>
    </div>

    <div class="intent-list-stack">
      <div class="intent-list-section">
        <div class="intent-list-stack-2">
          <div class="intent-list-section-2">
            <Search
              class="intent-list-search"
            />
            <Input
              :value="keyword"
              @input="
                (event) => {
                  setKeyword((event.target as HTMLInputElement).value)
                  setPageNo(1)
                }
              "
              placeholder="搜索意图名称/ID..."
              aria-label="搜索意图名称或ID"
              :className="FILTER_INPUT_CLASS"
            />
          </div>

          <div class="intent-list-row">
            <Select
              :modelValue="levelFilter"
              @update:model-value="
                (value) => {
                  setLevelFilter(value)
                  setPageNo(1)
                }
              "
              ><SelectTrigger
                aria-label="层级筛选"
                :className="cn('intent-list-select-trigger', FILTER_SELECT_TRIGGER_CLASS)"
                ><SelectValue placeholder="层级" /></SelectTrigger
              ><SelectContent
                ><SelectItem :value="ALL_VALUE">全部层级</SelectItem
                ><template v-for="option in LEVEL_OPTIONS" :key="option.value"
                  ><SelectItem :value="String(option.value)">{{
                    option.label
                  }}</SelectItem></template
                ></SelectContent
              ></Select
            >

            <Select
              :modelValue="kindFilter"
              @update:model-value="
                (value) => {
                  setKindFilter(value)
                  setPageNo(1)
                }
              "
              ><SelectTrigger
                aria-label="类型筛选"
                :className="cn('intent-list-select-trigger', FILTER_SELECT_TRIGGER_CLASS)"
                ><SelectValue placeholder="类型" /></SelectTrigger
              ><SelectContent
                ><SelectItem :value="ALL_VALUE">全部类型</SelectItem
                ><template v-for="option in KIND_OPTIONS" :key="option.value"
                  ><SelectItem :value="String(option.value)">{{
                    option.label
                  }}</SelectItem></template
                ></SelectContent
              ></Select
            >

            <Select
              :modelValue="statusFilter"
              @update:model-value="
                (value) => {
                  setStatusFilter(value)
                  setPageNo(1)
                }
              "
              ><SelectTrigger
                aria-label="状态筛选"
                :className="cn('intent-list-select-trigger', FILTER_SELECT_TRIGGER_CLASS)"
                ><SelectValue placeholder="状态" /></SelectTrigger
              ><SelectContent
                ><SelectItem :value="ALL_VALUE">全部状态</SelectItem
                ><SelectItem value="enabled">仅启用</SelectItem
                ><SelectItem value="disabled">仅禁用</SelectItem></SelectContent
              ></Select
            >

            <Select
              :modelValue="parentFilter"
              @update:model-value="
                (value) => {
                  setParentFilter(value)
                  setPageNo(1)
                }
              "
              ><SelectTrigger
                aria-label="父节点筛选"
                :className="cn('intent-list-select-trigger-2', FILTER_SELECT_TRIGGER_CLASS)"
                ><SelectValue placeholder="父节点" /></SelectTrigger
              ><SelectContent className="intent-list-select-content"
                ><template v-for="option in parentOptions" :key="option.value"
                  ><SelectItem :value="option.value" :title="option.label" className="intent-list-select-item"
                    ><span class="intent-list-marker">{{ option.label }}</span></SelectItem
                  ></template
                ></SelectContent
              ></Select
            >

            <Button
              variant="outline"
              className="intent-list-button"
              @click="loadIntentTree"
              :disabled="loading"
              ><RefreshCw :class="cn('intent-list-refresh-cw', loading && 'intent-list-refresh-cw-2')" />刷新</Button
            >
            <Button
              variant="outline"
              className="intent-list-button-2"
              @click="handleResetFilters"
              ><X class="intent-list-refresh-cw" />清空筛选</Button
            >
          </div>
        </div>
      </div>
    </div>

    <Card className="intent-list-card"
      ><CardContent className="intent-list-card-content"
        ><template v-if="selectedRows.length > 0"
          ><div class="intent-list-section-3">
            <div
              class="intent-list-row-2"
            >
              <span class="intent-list-label"
                >已选 {{ selectedRows.length }} 项</span
              >
              <div class="intent-list-row">
                <Button
                  size="sm"
                  variant="outline"
                  className="intent-list-button-3"
                  :disabled="isBatchDisabled"
                  @click="() => runBatchUpdateEnabled(1)"
                  >批量启用</Button
                >
                <Button
                  size="sm"
                  variant="outline"
                  className="intent-list-button-3"
                  :disabled="isBatchDisabled"
                  @click="() => runBatchUpdateEnabled(0)"
                  >批量禁用</Button
                >
                <AlertDialog
                  ><AlertDialogTrigger :asChild="true"
                    ><Button
                      size="sm"
                      variant="ghost"
                      className="intent-list-button-4"
                      :disabled="isBatchDisabled"
                      >批量删除</Button
                    ></AlertDialogTrigger
                  ><AlertDialogContent
                    ><AlertDialogHeader
                      ><AlertDialogTitle>确认批量删除？</AlertDialogTitle
                      ><AlertDialogDescription
                        >将删除已选中的{{
                          selectedRows.length
                        }}个意图节点，该操作不可恢复。</AlertDialogDescription
                      ></AlertDialogHeader
                    ><AlertDialogFooter
                      ><AlertDialogCancel>取消</AlertDialogCancel
                      ><AlertDialogAction
                        className="intent-list-alert-dialog-action"
                        @click="runBatchDelete"
                        >删除</AlertDialogAction
                      ></AlertDialogFooter
                    ></AlertDialogContent
                  ></AlertDialog
                >
              </div>
            </div>
          </div></template
        ><template v-if="loading"
          ><div class="intent-list-section-4">加载中...</div></template
        ><template v-else
          ><template v-if="pageRows.length === 0"
            ><div class="intent-list-section-4">
              {{
                rows.length === 0
                  ? '暂无意图节点，请先在意图树配置中创建'
                  : '没有匹配结果，请调整筛选条件'
              }}
            </div></template
          ><template v-else
            ><Table className="intent-list-table"
              ><TableHeader
                ><TableRow
                  ><TableHead className="intent-list-table-head"
                    ><Checkbox
                      :modelValue="
                        allPageSelected ? true : somePageSelected ? 'indeterminate' : false
                      "
                      @update:model-value="(checked) => togglePageSelect(checked === true)"
                      aria-label="全选当前页"
                      :disabled="batchSubmitting !== null || pageRows.length === 0" /></TableHead
                  ><TableHead className="intent-list-table-head-2">意图节点</TableHead
                  ><TableHead className="intent-list-table-head-3">层级</TableHead
                  ><TableHead className="intent-list-table-head-3">类型</TableHead
                  ><TableHead className="intent-list-table-head-4">路径</TableHead
                  ><TableHead className="intent-list-select-trigger-2">关联资源</TableHead
                  ><TableHead className="intent-list-table-head-5">示例数</TableHead
                  ><TableHead className="intent-list-table-head-5">状态</TableHead
                  ><TableHead
                    className="intent-list-table-head-6"
                    >操作</TableHead
                  ></TableRow
                ></TableHeader
              ><TableBody
                ><template v-for="row in pageRows" :key="row.id"
                  ><TableRow className="group intent-list-table-row"
                    ><TableCell
                      ><Checkbox
                        :modelValue="selectedIdSet.has(row.id)"
                        @update:model-value="(checked) => toggleRowSelect(row.id, checked === true)"
                        :aria-label="`选择 ${row.name}`"
                        :disabled="batchSubmitting !== null" /></TableCell
                    ><TableCell
                      ><div class="intent-list-stack-3">
                        <div class="intent-list-row-3">
                          <span class="intent-list-label-2">{{ row.name }}</span>
                          <span
                            class="intent-list-label-3"
                          >
                            {{ row.intentCode }}
                          </span>
                        </div>
                      </div></TableCell
                    ><TableCell
                      ><Badge
                        variant="outline"
                        :className="cn('intent-list-badge', resolveLevelBadgeClass(row.level))"
                        >{{ resolveLevelLabel(row.level) }}</Badge
                      ></TableCell
                    ><TableCell
                      ><Badge :variant="resolveKindBadge(row.kind)">{{
                        resolveKindLabel(row.kind)
                      }}</Badge></TableCell
                    ><TableCell
                      ><div class="intent-list-row-4">
                        <template
                          v-for="(segment, index) in row.pathNames"
                          :key="`${row.id}-${segment}-${index}`"
                          ><span class="intent-list-marker-2">
                            <template v-if="index > 0"
                              ><span class="intent-list-label-4">/</span></template
                            >
                            <button
                              type="button"
                              :class="
                                cn(
                                  'intent-list-button-5',
                                  index === row.pathNames.length - 1
                                    ? 'intent-list-button-6'
                                    : 'intent-list-button-7'
                                )
                              "
                              @click="
                                () =>
                                  void router.push(
                                    `/admin/intent-tree?intentCode=${encodeURIComponent(row.pathCodes[index])}`
                                  )
                              "
                            >
                              {{ segment }}
                            </button>
                          </span></template
                        >
                      </div></TableCell
                    ><TableCell
                      ><div class="intent-list-stack-4">
                        <template v-if="row.kind === 0"
                          ><template v-if="resolveCollections(row).length === 0"
                            ><span class="intent-list-label-5">-</span></template
                          ><template v-else
                            ><div
                              class="intent-list-row-4"
                              :title="resolveResourceText(row)"
                            >
                              <template
                                v-for="collectionName in resolveCollections(row).slice(0, 2)"
                                :key="collectionName"
                                ><Badge
                                  variant="secondary"
                                  className="intent-list-badge-2"
                                  >{{
                                    knowledgeBaseNameMap.get(collectionName) || collectionName
                                  }}</Badge
                                ></template
                              >
                              <template v-if="resolveCollections(row).length > 2"
                                ><Badge variant="outline" className="intent-list-badge-3"
                                  >+{{ resolveCollections(row).length - 2 }}</Badge
                                ></template
                              >
                            </div></template
                          ></template
                        ><template v-else
                          ><div
                            class="intent-list-section-5"
                            :title="resolveResourceText(row)"
                          >
                            {{ resolveResourceText(row) }}
                          </div></template
                        >
                        <p class="intent-list-text">TopK: {{ row.topK ?? '全局默认' }}</p>
                      </div></TableCell
                    ><TableCell
                      ><span class="intent-list-label-6">{{
                        row.exampleCount
                      }}</span></TableCell
                    ><TableCell
                      ><Badge
                        :variant="row.enabled === 0 ? 'secondary' : 'default'"
                        :className="
                          cn(
                            row.enabled === 0
                              ? 'intent-list-badge-4'
                              : 'intent-list-badge-5'
                          )
                        "
                        >{{ row.enabled === 0 ? '禁用' : '启用' }}</Badge
                      ></TableCell
                    ><TableCell
                      className="intent-list-table-cell"
                      ><div class="intent-list-row-3">
                        <Button
                          size="sm"
                          variant="outline"
                          className="intent-list-button-8"
                          title="编辑"
                          :aria-label="`编辑 ${row.name}`"
                          @click="
                            () =>
                              void router.push(
                                { name: 'IntentEdit', params: { id: row.id }, query: { from: route.fullPath.split('#', 1)[0] } }
                              )
                          "
                          ><Pencil class="intent-list-pencil" />编辑</Button
                        >
                        <Button
                          size="sm"
                          variant="ghost"
                          className="intent-list-button-8"
                          title="定位树"
                          :aria-label="`定位 ${row.name} 到意图树`"
                          @click="
                            () =>
                              void router.push(
                                { name: 'IntentTree', query: { intentCode: row.intentCode } }
                              )
                          "
                          ><GitBranch class="intent-list-pencil" />定位树</Button
                        >
                      </div></TableCell
                    ></TableRow
                  ></template
                ></TableBody
              ></Table
            ></template
          ></template
        ></CardContent
      ></Card
    >

    <template v-if="showPagination"
      ><div class="intent-list-row-5">
        <span> 共 {{ total }} 条，显示 {{ rangeStart }}-{{ rangeEnd }} </span>
        <div class="intent-list-row">
          <span>每页</span>
          <Select
            :modelValue="String(pageSize)"
            @update:model-value="
              (value) => {
                setPageSize(Number(value))
                setPageNo(1)
              }
            "
            ><SelectTrigger className="intent-list-select-trigger-3"><SelectValue /></SelectTrigger
            ><SelectContent
              ><template v-for="size in PAGE_SIZE_OPTIONS" :key="size"
                ><SelectItem :value="String(size)">{{ size }}条</SelectItem></template
              ></SelectContent
            ></Select
          >
          <Button
            variant="outline"
            size="sm"
            @click="() => setPageNo(1)"
            :disabled="currentPage <= 1"
            >首页</Button
          >
          <Button
            variant="outline"
            size="sm"
            @click="() => setPageNo((prev) => Math.max(1, prev - 1))"
            :disabled="currentPage <= 1"
            >上一页</Button
          >
          <span> {{ currentPage }} / {{ totalPages }} </span>
          <Button
            variant="outline"
            size="sm"
            @click="() => setPageNo((prev) => Math.min(totalPages, prev + 1))"
            :disabled="currentPage >= totalPages"
            >下一页</Button
          >
          <Button
            variant="outline"
            size="sm"
            @click="() => setPageNo(totalPages)"
            :disabled="currentPage >= totalPages"
            >末页</Button
          >
        </div>
      </div></template
    >
  </div>
</template>

<style scoped>
:where(.intent-list-appearance):is(.intent-list-appearance) {
  height: 2.5rem;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:where(.intent-list-appearance):is(.intent-list-appearance):focus {
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-offset-width: 0px;
}

:where(.intent-list-appearance):is(.intent-list-appearance):focus-visible {
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-offset-width: 0px;
}

:where(.intent-list-appearance):is(.intent-list-appearance)[data-state="open"] {
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
}

:where(.intent-list-appearance-2):is(.intent-list-appearance-2) {
  height: 2.5rem;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  padding-left: 2.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:where(.intent-list-appearance-2):is(.intent-list-appearance-2):focus-visible {
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-offset-width: 0px;
}

:where(.intent-list-resolve-level-badge):is(.intent-list-resolve-level-badge) {
  --tw-border-opacity: 1;
  border-color: rgb(145 213 255 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(230 247 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(24 144 255 / var(--tw-text-opacity, 1));
}

:where(.intent-list-resolve-level-badge-2):is(.intent-list-resolve-level-badge-2) {
  --tw-border-opacity: 1;
  border-color: rgb(183 235 143 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(246 255 237 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(82 196 26 / var(--tw-text-opacity, 1));
}

:where(.intent-list-resolve-level-badge-3):is(.intent-list-resolve-level-badge-3) {
  --tw-border-opacity: 1;
  border-color: rgb(255 213 145 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 247 230 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(250 140 22 / var(--tw-text-opacity, 1));
}

:where(.intent-list-resolve-level-badge-4):is(.intent-list-resolve-level-badge-4) {
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:where(.intent-list-stack):is(.intent-list-stack) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.75rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.75rem * var(--tw-space-y-reverse));
}

:where(.intent-list-section):is(.intent-list-section) {
  border-radius: 0.75rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding: 0.75rem;
}

:where(.intent-list-stack-2):is(.intent-list-stack-2) {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

:where(.intent-list-section-2):is(.intent-list-section-2) {
  position: relative;
  width: 100%;
}

:where(.intent-list-search):is(.intent-list-search) {
  pointer-events: none;
  position: absolute;
  left: 0.75rem;
  top: 50%;
  height: 1rem;
  width: 1rem;
  --tw-translate-y: -50%;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.intent-list-row):is(.intent-list-row) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

:where(.intent-list-select-trigger):is(.intent-list-select-trigger) {
  width: 136px;
}

:where(.intent-list-select-trigger-2):is(.intent-list-select-trigger-2) {
  width: 220px;
}

:global(.intent-list-select-content) {
  max-height: 22rem;
}

:global(.intent-list-select-item) {
  max-width: 32rem;
}

:where(.intent-list-marker):is(.intent-list-marker) {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:where(.intent-list-button):is(.intent-list-button) {
  height: 2.5rem;
  gap: 0.375rem;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:where(.intent-list-refresh-cw):is(.intent-list-refresh-cw) {
  height: 1rem;
  width: 1rem;
}

:where(.intent-list-refresh-cw-2):is(.intent-list-refresh-cw-2) {
  animation: spin 1s linear infinite;
}

:where(.intent-list-button-2):is(.intent-list-button-2) {
  height: 2.5rem;
  gap: 0.375rem;
  --tw-border-opacity: 1;
  border-color: rgb(254 205 211 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 241 242 / var(--tw-bg-opacity, 1));
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(190 18 60 / var(--tw-text-opacity, 1));
}

:where(.intent-list-button-2):is(.intent-list-button-2):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(255 228 230 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(159 18 57 / var(--tw-text-opacity, 1));
}

:where(.intent-list-card):is(.intent-list-card) {
  overflow: hidden;
}

:where(.intent-list-card-content):is(.intent-list-card-content) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.75rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.75rem * var(--tw-space-y-reverse));
}

:where(.intent-list-card-content):is(.intent-list-card-content) {
  padding-top: 1rem;
}

:where(.intent-list-section-3):is(.intent-list-section-3) {
  margin-left: -1.5rem;
  margin-right: -1.5rem;
}

:where(.intent-list-row-2):is(.intent-list-row-2) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  border-radius: 0px;
  border-top-width: 1px;
  border-bottom-width: 1px;
  border-color: rgb(226 232 240 / 0.8);
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
  padding-left: 1.5rem;
  padding-right: 1.5rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
}

:where(.intent-list-label):is(.intent-list-label) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:where(.intent-list-button-3):is(.intent-list-button-3) {
  height: 2rem;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  font-size: 0.75rem;
  line-height: 1rem;
}

:where(.intent-list-button-4):is(.intent-list-button-4) {
  height: 2rem;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  font-size: 0.75rem;
  line-height: 1rem;
  color: hsl(var(--destructive));
}

:where(.intent-list-button-4):is(.intent-list-button-4):hover {
  color: hsl(var(--destructive));
}

:where(.intent-list-alert-dialog-action):is(.intent-list-alert-dialog-action) {
  background-color: hsl(var(--destructive));
  color: hsl(var(--destructive-foreground));
}

:where(.intent-list-alert-dialog-action):is(.intent-list-alert-dialog-action):hover {
  background-color: hsl(var(--destructive) / 0.9);
}

:where(.intent-list-section-4):is(.intent-list-section-4) {
  padding-top: 2.5rem;
  padding-bottom: 2.5rem;
  text-align: center;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.ui-table-wrap) :deep(.intent-list-table) {
  min-width: 1280px;
}

:where(.ui-table-wrap) :deep(.intent-list-table td) {
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
}

:where(.ui-table-wrap) :deep(.intent-list-table th) {
  height: 2.5rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
}

:where(.intent-list-table-head):is(.intent-list-table-head) {
  width: 48px;
}

:where(.intent-list-table-head-2):is(.intent-list-table-head-2) {
  width: 300px;
}

:where(.intent-list-table-head-3):is(.intent-list-table-head-3) {
  width: 120px;
}

:where(.intent-list-table-head-4):is(.intent-list-table-head-4) {
  width: 320px;
}

:where(.intent-list-table-head-5):is(.intent-list-table-head-5) {
  width: 90px;
}

:where(.intent-list-table-head-6):is(.intent-list-table-head-6) {
  position: sticky;
  right: 0px;
  z-index: 20;
  width: 180px;
  --tw-bg-opacity: 1;
  background-color: rgb(249 250 251 / var(--tw-bg-opacity, 1));
  text-align: left;
  --tw-shadow: -1px 0 0 rgba(226,232,240,1);
  --tw-shadow-colored: -1px 0 0 var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.intent-list-table-row):is(.intent-list-table-row) {
  font-size: 13px;
}

:where(.intent-list-table-row):is(.intent-list-table-row):hover {
  --tw-bg-opacity: 1 !important;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1)) !important;
}

:where(.intent-list-stack-3):is(.intent-list-stack-3) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.125rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.125rem * var(--tw-space-y-reverse));
}

:where(.intent-list-row-3):is(.intent-list-row-3) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.intent-list-label-2):is(.intent-list-label-2) {
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(15 23 42 / var(--tw-text-opacity, 1));
}

:where(.intent-list-label-3):is(.intent-list-label-3) {
  border-radius: 9999px;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:where(.intent-list-badge):is(.intent-list-badge) {
  font-weight: 500;
}

:where(.intent-list-row-4):is(.intent-list-row-4) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem;
}

:where(.intent-list-marker-2):is(.intent-list-marker-2) {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

:where(.intent-list-label-4):is(.intent-list-label-4) {
  --tw-text-opacity: 1;
  color: rgb(203 213 225 / var(--tw-text-opacity, 1));
}

:where(.intent-list-button-5):is(.intent-list-button-5) {
  border-radius: 0.25rem;
  padding-left: 0.375rem;
  padding-right: 0.375rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-size: 0.75rem;
  line-height: 1rem;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.intent-list-button-6):is(.intent-list-button-6) {
  --tw-bg-opacity: 1;
  background-color: rgb(241 245 249 / var(--tw-bg-opacity, 1));
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:where(.intent-list-button-6):is(.intent-list-button-6):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(226 232 240 / var(--tw-bg-opacity, 1));
}

:where(.intent-list-button-7):is(.intent-list-button-7) {
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.intent-list-button-7):is(.intent-list-button-7):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(241 245 249 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:where(.intent-list-stack-4):is(.intent-list-stack-4) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.25rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.25rem * var(--tw-space-y-reverse));
}

:where(.intent-list-label-5):is(.intent-list-label-5) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.intent-list-badge-2):is(.intent-list-badge-2) {
  max-width: 9rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 400;
}

:where(.intent-list-badge-3):is(.intent-list-badge-3) {
  font-weight: 400;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:where(.intent-list-section-5):is(.intent-list-section-5) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:where(.intent-list-text):is(.intent-list-text) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.intent-list-label-6):is(.intent-list-label-6) {
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:where(.intent-list-badge-4):is(.intent-list-badge-4) {
  --tw-border-opacity: 1;
  border-color: rgb(217 217 217 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(250 250 250 / var(--tw-bg-opacity, 1));
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(140 140 140 / var(--tw-text-opacity, 1));
}

:where(.intent-list-badge-5):is(.intent-list-badge-5) {
  --tw-border-opacity: 1;
  border-color: rgb(183 235 143 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(246 255 237 / var(--tw-bg-opacity, 1));
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(82 196 26 / var(--tw-text-opacity, 1));
}

:where(.intent-list-table-cell):is(.intent-list-table-cell) {
  position: sticky;
  right: 0px;
  z-index: 10;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  --tw-shadow: -1px 0 0 rgba(226,232,240,1);
  --tw-shadow-colored: -1px 0 0 var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

.group:hover :where(.intent-list-table-cell):is(.intent-list-table-cell) {
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
}

:where(.intent-list-button-8):is(.intent-list-button-8) {
  height: 2rem;
  padding-left: 0.625rem;
  padding-right: 0.625rem;
  font-size: 0.75rem;
  line-height: 1rem;
}

:where(.intent-list-pencil):is(.intent-list-pencil) {
  margin-right: 0.125rem;
  height: 1rem;
  width: 1rem;
}

:where(.intent-list-row-5):is(.intent-list-row-5) {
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

:where(.intent-list-select-trigger-3):is(.intent-list-select-trigger-3) {
  height: 2rem;
  width: 92px;
}

@media (min-width: 1024px) {
  :where(.intent-list-stack-2):is(.intent-list-stack-2) {
    flex-direction: row;
    align-items: center;
  }
}

@media (min-width: 1024px) {
  :where(.intent-list-section-2):is(.intent-list-section-2) {
    min-width: 280px;
    max-width: 420px;
    flex: 1 1 0%;
  }
}

@keyframes spin {
    to {
        transform: rotate(360deg)
    }
}
</style>
