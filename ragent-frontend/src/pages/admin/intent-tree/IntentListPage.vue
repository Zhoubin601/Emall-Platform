<script setup lang="ts">
import { refSetter, mountEffect, watchEffectWithCleanup } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { useLocation, useNavigate } from '@/router/navigation'
import { GitBranch, Pencil, RefreshCw, Search, X } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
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
} from '@/components/ui/alert-dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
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
  'h-10 text-sm border-slate-200 focus:ring-0 focus:ring-offset-0 focus-visible:ring-0 focus-visible:ring-offset-0 data-[state=open]:border-slate-200 data-[state=open]:ring-0'
const FILTER_INPUT_CLASS =
  'h-10 border-slate-200 pl-10 text-sm focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:border-slate-200'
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
  if (value === 0) return 'border-[#91d5ff] bg-[#e6f7ff] text-[#1890FF]'
  if (value === 1) return 'border-[#b7eb8f] bg-[#f6ffed] text-[#52C41A]'
  if (value === 2) return 'border-[#ffd591] bg-[#fff7e6] text-[#FA8C16]'
  return 'border-slate-200 bg-slate-50 text-slate-600'
}
const location = useLocation()
const navigate = useNavigate()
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

    <div class="space-y-3">
      <div class="rounded-xl border border-slate-200 bg-white p-3">
        <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div class="relative w-full lg:min-w-[280px] lg:max-w-[420px] lg:flex-1">
            <Search
              class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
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

          <div class="flex flex-wrap items-center gap-2">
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
                :className="cn('w-[136px]', FILTER_SELECT_TRIGGER_CLASS)"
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
                :className="cn('w-[136px]', FILTER_SELECT_TRIGGER_CLASS)"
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
                :className="cn('w-[136px]', FILTER_SELECT_TRIGGER_CLASS)"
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
                :className="cn('w-[220px]', FILTER_SELECT_TRIGGER_CLASS)"
                ><SelectValue placeholder="父节点" /></SelectTrigger
              ><SelectContent className="max-h-[22rem]"
                ><template v-for="option in parentOptions" :key="option.value"
                  ><SelectItem :value="option.value" :title="option.label" className="max-w-[32rem]"
                    ><span class="block truncate">{{ option.label }}</span></SelectItem
                  ></template
                ></SelectContent
              ></Select
            >

            <Button
              variant="outline"
              className="h-10 gap-1.5 border-slate-200 px-3 text-sm"
              @click="loadIntentTree"
              :disabled="loading"
              ><RefreshCw :class="cn('h-4 w-4', loading && 'animate-spin')" />刷新</Button
            >
            <Button
              variant="outline"
              className="h-10 gap-1.5 border-rose-200 bg-rose-50 px-3 text-sm font-medium text-rose-700 hover:bg-rose-100 hover:text-rose-800"
              @click="handleResetFilters"
              ><X class="h-4 w-4" />清空筛选</Button
            >
          </div>
        </div>
      </div>
    </div>

    <Card className="overflow-hidden"
      ><CardContent className="space-y-3 pt-4"
        ><template v-if="selectedRows.length > 0"
          ><div class="-mx-6">
            <div
              class="flex flex-wrap items-center justify-between gap-2 rounded-none border-y border-slate-200/80 bg-slate-50 px-6 py-2"
            >
              <span class="text-sm font-medium text-slate-700"
                >已选 {{ selectedRows.length }} 项</span
              >
              <div class="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 px-3 text-xs"
                  :disabled="isBatchDisabled"
                  @click="() => runBatchUpdateEnabled(1)"
                  >批量启用</Button
                >
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 px-3 text-xs"
                  :disabled="isBatchDisabled"
                  @click="() => runBatchUpdateEnabled(0)"
                  >批量禁用</Button
                >
                <AlertDialog
                  ><AlertDialogTrigger :asChild="true"
                    ><Button
                      size="sm"
                      variant="ghost"
                      className="h-8 px-3 text-xs text-destructive hover:text-destructive"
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
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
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
          ><div class="py-10 text-center text-muted-foreground">加载中...</div></template
        ><template v-else
          ><template v-if="pageRows.length === 0"
            ><div class="py-10 text-center text-muted-foreground">
              {{
                rows.length === 0
                  ? '暂无意图节点，请先在意图树配置中创建'
                  : '没有匹配结果，请调整筛选条件'
              }}
            </div></template
          ><template v-else
            ><Table className="min-w-[1280px] [&amp;_th]:h-10 [&amp;_th]:py-2 [&amp;_td]:py-2"
              ><TableHeader
                ><TableRow
                  ><TableHead className="w-[48px]"
                    ><Checkbox
                      :modelValue="
                        allPageSelected ? true : somePageSelected ? 'indeterminate' : false
                      "
                      @update:model-value="(checked) => togglePageSelect(checked === true)"
                      aria-label="全选当前页"
                      :disabled="batchSubmitting !== null || pageRows.length === 0" /></TableHead
                  ><TableHead className="w-[300px]">意图节点</TableHead
                  ><TableHead className="w-[120px]">层级</TableHead
                  ><TableHead className="w-[120px]">类型</TableHead
                  ><TableHead className="w-[320px]">路径</TableHead
                  ><TableHead className="w-[220px]">关联资源</TableHead
                  ><TableHead className="w-[90px]">示例数</TableHead
                  ><TableHead className="w-[90px]">状态</TableHead
                  ><TableHead
                    className="sticky right-0 z-20 w-[180px] bg-[#F9FAFB] text-left shadow-[-1px_0_0_rgba(226,232,240,1)]"
                    >操作</TableHead
                  ></TableRow
                ></TableHeader
              ><TableBody
                ><template v-for="row in pageRows" :key="row.id"
                  ><TableRow className="group text-[13px] hover:!bg-slate-50"
                    ><TableCell
                      ><Checkbox
                        :modelValue="selectedIdSet.has(row.id)"
                        @update:model-value="(checked) => toggleRowSelect(row.id, checked === true)"
                        :aria-label="`选择 ${row.name}`"
                        :disabled="batchSubmitting !== null" /></TableCell
                    ><TableCell
                      ><div class="space-y-0.5">
                        <div class="flex items-center gap-2">
                          <span class="font-semibold text-slate-900">{{ row.name }}</span>
                          <span
                            class="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-600"
                          >
                            {{ row.intentCode }}
                          </span>
                        </div>
                      </div></TableCell
                    ><TableCell
                      ><Badge
                        variant="outline"
                        :className="cn('font-medium', resolveLevelBadgeClass(row.level))"
                        >{{ resolveLevelLabel(row.level) }}</Badge
                      ></TableCell
                    ><TableCell
                      ><Badge :variant="resolveKindBadge(row.kind)">{{
                        resolveKindLabel(row.kind)
                      }}</Badge></TableCell
                    ><TableCell
                      ><div class="flex flex-wrap items-center gap-1">
                        <template
                          v-for="(segment, index) in row.pathNames"
                          :key="`${row.id}-${segment}-${index}`"
                          ><span class="inline-flex items-center gap-1">
                            <template v-if="index > 0"
                              ><span class="text-slate-300">/</span></template
                            >
                            <button
                              type="button"
                              :class="
                                cn(
                                  'rounded px-1.5 py-0.5 text-xs transition-colors',
                                  index === row.pathNames.length - 1
                                    ? 'bg-slate-100 text-slate-600 font-medium hover:bg-slate-200'
                                    : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'
                                )
                              "
                              @click="
                                () =>
                                  navigate(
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
                      ><div class="space-y-1">
                        <template v-if="row.kind === 0"
                          ><template v-if="resolveCollections(row).length === 0"
                            ><span class="text-sm text-slate-400">-</span></template
                          ><template v-else
                            ><div
                              class="flex flex-wrap items-center gap-1"
                              :title="resolveResourceText(row)"
                            >
                              <template
                                v-for="collectionName in resolveCollections(row).slice(0, 2)"
                                :key="collectionName"
                                ><Badge
                                  variant="secondary"
                                  className="max-w-[9rem] truncate font-normal"
                                  >{{
                                    knowledgeBaseNameMap.get(collectionName) || collectionName
                                  }}</Badge
                                ></template
                              >
                              <template v-if="resolveCollections(row).length > 2"
                                ><Badge variant="outline" className="font-normal text-slate-500"
                                  >+{{ resolveCollections(row).length - 2 }}</Badge
                                ></template
                              >
                            </div></template
                          ></template
                        ><template v-else
                          ><div
                            class="truncate text-sm text-slate-700"
                            :title="resolveResourceText(row)"
                          >
                            {{ resolveResourceText(row) }}
                          </div></template
                        >
                        <p class="text-xs text-slate-400">TopK: {{ row.topK ?? '全局默认' }}</p>
                      </div></TableCell
                    ><TableCell
                      ><span class="font-medium text-slate-700">{{
                        row.exampleCount
                      }}</span></TableCell
                    ><TableCell
                      ><Badge
                        :variant="row.enabled === 0 ? 'secondary' : 'default'"
                        :className="
                          cn(
                            row.enabled === 0
                              ? 'border-[#d9d9d9] bg-[#fafafa] text-[#8c8c8c] font-semibold'
                              : 'border-[#b7eb8f] bg-[#f6ffed] text-[#52C41A] font-semibold'
                          )
                        "
                        >{{ row.enabled === 0 ? '禁用' : '启用' }}</Badge
                      ></TableCell
                    ><TableCell
                      className="sticky right-0 z-10 bg-white shadow-[-1px_0_0_rgba(226,232,240,1)] group-hover:bg-slate-50"
                      ><div class="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-2.5 text-xs"
                          title="编辑"
                          :aria-label="`编辑 ${row.name}`"
                          @click="
                            () =>
                              navigate(
                                `/admin/intent-list/${row.id}/edit?from=${encodeURIComponent(`${location.pathname}${location.search}`)}`
                              )
                          "
                          ><Pencil class="mr-0.5 h-4 w-4" />编辑</Button
                        >
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2.5 text-xs"
                          title="定位树"
                          :aria-label="`定位 ${row.name} 到意图树`"
                          @click="
                            () =>
                              navigate(
                                `/admin/intent-tree?intentCode=${encodeURIComponent(row.intentCode)}`
                              )
                          "
                          ><GitBranch class="mr-0.5 h-4 w-4" />定位树</Button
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
      ><div class="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
        <span> 共 {{ total }} 条，显示 {{ rangeStart }}-{{ rangeEnd }} </span>
        <div class="flex flex-wrap items-center gap-2">
          <span>每页</span>
          <Select
            :modelValue="String(pageSize)"
            @update:model-value="
              (value) => {
                setPageSize(Number(value))
                setPageNo(1)
              }
            "
            ><SelectTrigger className="h-8 w-[92px]"><SelectValue /></SelectTrigger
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
