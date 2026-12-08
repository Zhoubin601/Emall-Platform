<script setup lang="ts">
defineOptions({
  name: 'KnowledgeChunksPage',
  inheritAttrs: false
})
import { createTextVNode, createVNode, defineComponent, computed, shallowRef } from 'vue'
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { useRoute, useRouter } from 'vue-router'
import { CircleHelp, PenSquare, Plus, RefreshCw, ShieldCheck, ShieldX, Trash2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.vue'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table.vue'
import { Input } from '@/components/ui/input.vue'
import { Textarea } from '@/components/ui/textarea.vue'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip.vue'
import RelativeTime from '@/components/common/RelativeTime.vue'
import type { KnowledgeChunk, KnowledgeDocument, PageResult } from '@/services/knowledgeService'
import {
  batchToggleChunks,
  createChunk,
  deleteChunk,
  toggleChunk,
  getChunksPage,
  getDocument,
  getKnowledgeBase,
  updateChunk
} from '@/services/knowledgeService'
import { getErrorMessage } from '@/utils/error'
const PAGE_SIZE = 10
const truncateText = (value?: string | null, max = 120) => {
  if (!value) return '-'
  if (value.length <= max) return value
  return `${value.slice(0, max)}...`
}
const enabledLabel = (enabled?: number | null) => (enabled === 1 ? '启用' : '禁用')
interface ChunkDialogProps {
  mode: 'create' | 'edit'
  open: boolean
  chunk?: KnowledgeChunk | null
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: { content: string; index?: number | null }) => Promise<void>
}
const ChunkDialog = defineComponent(
  (componentProps: ChunkDialogProps) => {
    const content = shallowRef(''),
      setContent = refSetter(content)
    const chunkIndex = shallowRef<string>(''),
      setChunkIndex = refSetter(chunkIndex)
    const saving = shallowRef(false),
      setSaving = refSetter(saving)
    const handleSubmit = async () => {
      const trimmed = content.value.trim()
      if (!trimmed) {
        toast.error('请输入内容')
        return
      }
      const indexValue = chunkIndex.value.trim() === '' ? null : Number(chunkIndex.value)
      if (
        chunkIndex.value.trim() !== '' &&
        (Number.isNaN(indexValue) || !Number.isInteger(indexValue) || (indexValue as number) < 0)
      ) {
        toast.error('序号必须为非负整数')
        return
      }
      setSaving(true)
      try {
        await componentProps.onSubmit({
          content: trimmed,
          index: indexValue
        })
      } catch (error) {
        toast.error(getErrorMessage(error, componentProps.mode === 'create' ? '创建失败' : '更新失败'))
        console.error(error)
      } finally {
        setSaving(false)
      }
    }
    watchEffectWithCleanup(
      () => {
        if (!componentProps.open) return
        if (componentProps.mode === 'edit') {
          setContent(componentProps.chunk?.content || '')
          setChunkIndex('')
          return
        }
        setContent('')
        setChunkIndex('')
      },
      () => [componentProps.open, componentProps.mode, componentProps.chunk]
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
                className: 'knowledge-chunks-dialog-content',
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
                        default: () => [componentProps.mode === 'create' ? '新建分块' : '编辑分块']
                      }),
                      createVNode(DialogDescription, null, {
                        default: () => ['手动维护分块内容']
                      })
                    ]
                  }),
                  createVNode(
                    'div',
                    {
                      class: 'sidebar-scroll knowledge-chunks-stack'
                    },
                    [
                      componentProps.mode === 'create' &&
                        createVNode(
                          'div',
                          {
                            class: 'knowledge-chunks-row'
                          },
                          [
                            createVNode(
                              'label',
                              {
                                class: 'knowledge-chunks-label'
                              },
                              [createTextVNode('序号')]
                            ),
                            createVNode(
                              Input,
                              {
                                type: 'number',
                                min: 0,
                                step: 1,
                                placeholder: '0、1...',
                                className:
                                  'knowledge-chunks-input',
                                value: chunkIndex.value,
                                onInput: (e: Event) => setChunkIndex((e.target as HTMLInputElement).value)
                              },
                              null
                            ),
                            createVNode(
                              'span',
                              {
                                class: 'knowledge-chunks-label-2'
                              },
                              [createTextVNode('留空则自动追加到末尾')]
                            )
                          ]
                        ),
                      createVNode(
                        'div',
                        {
                          class: 'knowledge-chunks-stack-2'
                        },
                        [
                          createVNode(
                            'label',
                            {
                              class: 'knowledge-chunks-label-3'
                            },
                            [createTextVNode('内容')]
                          ),
                          createVNode(
                            Textarea,
                            {
                              className: 'chunk-editor-textarea knowledge-chunks-textarea',
                              value: content.value,
                              onInput: (event: Event) =>
                                setContent((event.target as HTMLInputElement).value)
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
                          default: () => [saving.value ? '保存中...' : '保存']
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
    name: 'ChunkDialog',
    inheritAttrs: false,
    props: ['mode', 'open', 'chunk', 'onOpenChange', 'onSubmit']
  }
)
const route = useRoute()
const docId = computed(() => route.params.docId as string | undefined)
const kbId = computed(() => route.params.kbId as string | undefined)
const router = useRouter()
const doc = shallowRef<KnowledgeDocument | null>(null),
  setDoc = refSetter(doc)
const kbName = shallowRef(''),
  setKbName = refSetter(kbName)
const pageData = shallowRef<PageResult<KnowledgeChunk> | null>(null),
  setPageData = refSetter(pageData)
const pageNo = shallowRef(1),
  setPageNo = refSetter(pageNo)
const loading = shallowRef(false),
  setLoading = refSetter(loading)
const enabledFilter = shallowRef<number | undefined>(undefined),
  setEnabledFilter = refSetter(enabledFilter)
const selectedIds = shallowRef<Set<string>>(new Set()),
  setSelectedIds = refSetter(selectedIds)
const createOpen = shallowRef(false),
  setCreateOpen = refSetter(createOpen)
const editDialog = shallowRef<{
    open: boolean
    chunk: KnowledgeChunk | null
  }>({
    open: false,
    chunk: null
  }),
  setEditDialog = refSetter(editDialog)
const deleteTarget = shallowRef<KnowledgeChunk | null>(null),
  setDeleteTarget = refSetter(deleteTarget)
const chunks = computed(() => pageData.value?.records || [])
const selectedList = computed(() => Array.from(selectedIds.value))
const loadDocument = async () => {
  if (!docId.value) return
  try {
    const data = await getDocument(docId.value)
    setDoc(data)
  } catch (error) {
    toast.error(getErrorMessage(error, '加载文档失败'))
    console.error(error)
  }
}
const loadChunks = async (current = pageNo.value, enabled = enabledFilter.value) => {
  if (!docId.value) return
  setLoading(true)
  try {
    const data = await getChunksPage(docId.value, {
      current,
      size: PAGE_SIZE,
      enabled
    })
    setPageData(data)
  } catch (error) {
    toast.error(getErrorMessage(error, '加载分块失败'))
    console.error(error)
  } finally {
    setLoading(false)
  }
}
const allSelected = computed(
  () => chunks.value.length > 0 && chunks.value.every((chunk) => selectedIds.value.has(String(chunk.id)))
)
const toggleSelectAll = () => {
  if (allSelected.value) {
    setSelectedIds(new Set())
    return
  }
  const next = new Set(selectedIds.value)
  chunks.value.forEach((chunk) => next.add(String(chunk.id)))
  setSelectedIds(next)
}
const toggleSelect = (id: string) => {
  setSelectedIds((prev) => {
    const next = new Set(prev)
    if (next.has(id)) {
      next.delete(id)
    } else {
      next.add(id)
    }
    return next
  })
}
const handleBatchToggle = async (enabled: boolean) => {
  if (!docId.value) return
  if (selectedList.value.length === 0) {
    toast.error('请选择需要操作的分块')
    return
  }
  const targetValue = enabled ? 1 : 0
  const selectedChunks = chunks.value.filter((c) => selectedList.value.includes(String(c.id)))
  const needChange = selectedChunks.some((c) => c.enabled !== targetValue)
  if (!needChange) {
    toast.info(enabled ? '所选分块已全部启用' : '所选分块已全部禁用')
    return
  }
  try {
    await batchToggleChunks(docId.value, enabled, selectedList.value)
    toast.success(enabled ? '批量启用成功' : '批量禁用成功')
    setSelectedIds(new Set())
    await loadChunks(pageNo.value, enabledFilter.value)
  } catch (error) {
    toast.error(getErrorMessage(error, enabled ? '批量启用失败' : '批量禁用失败'))
    console.error(error)
  }
}
const handleDelete = async () => {
  if (!docId.value || !deleteTarget.value) return
  try {
    await deleteChunk(docId.value, String(deleteTarget.value.id))
    toast.success('删除成功')
    setDeleteTarget(null)
    await loadChunks(pageNo.value, enabledFilter.value)
  } catch (error) {
    toast.error(getErrorMessage(error, '删除失败'))
    console.error(error)
  }
}
const handleToggleEnabled = async (chunk: KnowledgeChunk) => {
  if (!docId.value) return
  try {
    const enable = chunk.enabled !== 1
    await toggleChunk(docId.value, String(chunk.id), enable)
    toast.success(enable ? '已启用' : '已禁用')
    await loadChunks(pageNo.value, enabledFilter.value)
  } catch (error) {
    toast.error(getErrorMessage(error, '操作失败'))
    console.error(error)
  }
}
watchEffectWithCleanup(
  () => {
    loadDocument()
  },
  () => [loadDocument]
)
watchEffectWithCleanup(
  () => {
    if (kbId.value) {
      getKnowledgeBase(kbId.value)
        .then((kb) => setKbName(kb.name))
        .catch(() => {})
    }
  },
  () => [kbId.value]
)
watchEffectWithCleanup(
  () => {
    loadChunks()
  },
  () => [loadChunks]
)
watchEffectWithCleanup(
  () => {
    setSelectedIds(new Set())
  },
  () => [docId.value, enabledFilter.value]
)
</script>

<template>
  <div class="admin-page">
    <div class="admin-page-header">
      <div>
        <h1 class="admin-page-title">分块管理</h1>
        <p class="admin-page-subtitle"
          >{{ doc?.docName || docId }}{{ ' ' }}{{ kbName ? `（知识库: ${kbName}）` : '' }}</p
        >
      </div>
      <div class="admin-page-actions">
        <Button variant="outline" @click="() => router.back()">返回文档</Button>
        <Button className="admin-primary-gradient" @click="() => setCreateOpen(true)">
          <Plus class="knowledge-chunks-plus" />
          新建分块
        </Button>
      </div>
    </div>
    <Card>
      <CardHeader>
        <div class="knowledge-chunks-stack-3">
          <div>
            <CardTitle>Chunk 列表</CardTitle>
            <CardDescription>支持编辑、启停、批量操作</CardDescription>
          </div>
          <div class="knowledge-chunks-row-2">
            <Select
              :modelValue="enabledFilter === undefined ? 'all' : String(enabledFilter)"
              :onUpdate:modelValue="
                (value: string) => {
                  setPageNo(1)
                  setEnabledFilter(value === 'all' ? undefined : Number(value))
                }
              "
            >
              <SelectTrigger className="knowledge-chunks-select-trigger">
                <SelectValue placeholder="启用状态" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                <SelectItem value="1">启用</SelectItem>
                <SelectItem value="0">禁用</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              @click="
                () => {
                  setPageNo(1)
                  loadChunks(1, enabledFilter)
                }
              "
            >
              <RefreshCw class="knowledge-chunks-plus" />
              刷新
            </Button>
            <Button
              variant="outline"
              @click="() => handleBatchToggle(true)"
              :disabled="selectedList.length === 0"
            >
              <ShieldCheck class="knowledge-chunks-plus" />
              批量启用
            </Button>
            <Button
              variant="outline"
              @click="() => handleBatchToggle(false)"
              :disabled="selectedList.length === 0"
            >
              <ShieldX class="knowledge-chunks-plus" />
              批量禁用
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <template v-if="loading">
          <div class="knowledge-chunks-section">加载中...</div>
        </template>
        <template v-else>
          <template v-if="chunks.length === 0">
            <div class="knowledge-chunks-section">暂无分块</div>
          </template>
          <template v-else>
            <Table className="knowledge-chunks-table">
              <TableHeader>
                <TableRow>
                  <TableHead className="knowledge-chunks-table-head">
                    <input type="checkbox" :checked="allSelected" @change="toggleSelectAll" />
                  </TableHead>
                  <TableHead className="knowledge-chunks-table-head-2">序号</TableHead>
                  <TableHead>内容</TableHead>
                  <TableHead className="knowledge-chunks-table-head-3">状态</TableHead>
                  <TableHead className="knowledge-chunks-table-head-3">字符数</TableHead>
                  <TableHead className="knowledge-chunks-table-head-3">
                    <span class="knowledge-chunks-marker">
                      Token
                      <TooltipProvider :delayDuration="0">
                        <Tooltip>
                          <TooltipTrigger :asChild="true">
                            <CircleHelp class="knowledge-chunks-circle-help" />
                          </TooltipTrigger>
                          <TooltipContent side="top">
                            <span class="knowledge-chunks-label-4">预估Token数，仅提供参考</span>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </span>
                  </TableHead>
                  <TableHead className="knowledge-chunks-table-head-4">更新时间</TableHead>
                  <TableHead className="knowledge-chunks-table-head-5">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="chunk in chunks" :key="chunk.id">
                  <TableCell>
                    <input
                      type="checkbox"
                      :checked="selectedIds.has(String(chunk.id))"
                      @change="() => toggleSelect(String(chunk.id))"
                    />
                  </TableCell>
                  <TableCell>{{ chunk.chunkIndex ?? '-' }}</TableCell>
                  <TableCell className="knowledge-chunks-table-cell">{{
                    truncateText(chunk.content)
                  }}</TableCell>
                  <TableCell>
                    <Badge :variant="chunk.enabled === 1 ? 'default' : 'outline'">{{
                      enabledLabel(chunk.enabled)
                    }}</Badge>
                  </TableCell>
                  <TableCell>{{ chunk.charCount ?? '-' }}</TableCell>
                  <TableCell>{{ chunk.tokenCount ?? '-' }}</TableCell>
                  <TableCell>
                    <RelativeTime :value="chunk.updateTime" />
                  </TableCell>
                  <TableCell className="knowledge-chunks-table-cell-2">
                    <div class="knowledge-chunks-row-3">
                      <Button
                        size="sm"
                        variant="outline"
                        @click="() => setEditDialog({ open: true, chunk })"
                      >
                        <PenSquare class="mr-0.1 knowledge-chunks-pen-square" />
                        编辑
                      </Button>
                      <Button size="sm" variant="outline" @click="() => handleToggleEnabled(chunk)">{{
                        chunk.enabled === 1 ? '禁用' : '启用'
                      }}</Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="knowledge-chunks-button"
                        @click="() => setDeleteTarget(chunk)"
                      >
                        <Trash2 class="mr-0.1 knowledge-chunks-pen-square" />
                        删除
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </template>
        </template>
        <template v-if="pageData">
          <div class="knowledge-chunks-row-4">
            <span>{{ '共 ' }}{{ pageData.total }}{{ ' 条' }}</span>
            <div class="knowledge-chunks-row-5">
              <Button
                variant="outline"
                size="sm"
                @click="() => setPageNo((prev) => Math.max(1, prev - 1))"
                :disabled="pageData.current <= 1"
                >上一页</Button
              >
              <span>{{ pageData.current }}{{ ' / ' }}{{ pageData.pages }}</span>
              <Button
                variant="outline"
                size="sm"
                @click="() => setPageNo((prev) => Math.min(pageData?.pages || 1, prev + 1))"
                :disabled="pageData.current >= pageData.pages"
                >下一页</Button
              >
            </div>
          </div>
        </template>
      </CardContent>
    </Card>
    <ChunkDialog
      mode="create"
      :open="createOpen"
      @openChange="setCreateOpen"
      :onSubmit="
        async (payload: { content: string; index?: number | null }) => {
          if (!docId) return
          await createChunk(docId, { content: payload.content, index: payload.index })
          toast.success('创建成功')
          setCreateOpen(false)
          await loadChunks(pageNo, enabledFilter)
        }
      "
    />
    <ChunkDialog
      mode="edit"
      :open="editDialog.open"
      :chunk="editDialog.chunk"
      :onOpenChange="(open: boolean) => setEditDialog({ open, chunk: open ? editDialog.chunk : null })"
      :onSubmit="
        async (payload: { content: string; index?: number | null }) => {
          if (!docId || !editDialog.chunk) return
          await updateChunk(docId, String(editDialog.chunk.id), { content: payload.content })
          toast.success('更新成功')
          setEditDialog({ open: false, chunk: null })
          await loadChunks(pageNo, enabledFilter)
        }
      "
    />
    <AlertDialog
      :open="Boolean(deleteTarget)"
      :onUpdate:open="(open: boolean) => (!open ? setDeleteTarget(null) : null)"
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>确认删除分块？</AlertDialogTitle>
          <AlertDialogDescription>该分块将被删除且向量会清理。</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction @click="handleDelete" className="knowledge-chunks-alert-dialog-action"
            >删除</AlertDialogAction
          >
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

<style scoped>
:global(.knowledge-chunks-dialog-content) {
  display: flex;
  max-height: 85vh;
  flex-direction: column;
  overflow: hidden;
}

:global(.knowledge-chunks-stack) {
  display: flex;
  flex: 1 1 0%;
  flex-direction: column;
  gap: 1rem;
  overflow-y: auto;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-bottom: 0.75rem;
}

:global(.knowledge-chunks-row) {
  display: flex;
  align-items: baseline;
  gap: 0.75rem;
  padding-top: 0.25rem;
}

:global(.knowledge-chunks-label) {
  flex-shrink: 0;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
}

:global(.knowledge-chunks-input) {
  height: 2rem;
  width: 6rem;
  appearance: textfield;
}

:global(.knowledge-chunks-input::-webkit-inner-spin-button) {
  appearance: none;
}

:global(.knowledge-chunks-input::-webkit-outer-spin-button) {
  appearance: none;
}

:global(.knowledge-chunks-label-2) {
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.knowledge-chunks-stack-2) {
  display: flex;
  min-height: 0px;
  flex: 1 1 0%;
  flex-direction: column;
}

:global(.knowledge-chunks-label-3) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
}

:global(.knowledge-chunks-textarea) {
  margin-top: 0.5rem;
  min-height: 280px;
  flex: 1 1 0%;
  resize: none;
}

:where(.knowledge-chunks-plus):is(.knowledge-chunks-plus) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.knowledge-chunks-stack-3):is(.knowledge-chunks-stack-3) {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

:where(.knowledge-chunks-row-2):is(.knowledge-chunks-row-2) {
  display: flex;
  flex: 1 1 0%;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
}

:where(.knowledge-chunks-select-trigger):is(.knowledge-chunks-select-trigger) {
  width: 160px;
}

:where(.knowledge-chunks-section):is(.knowledge-chunks-section) {
  padding-top: 2rem;
  padding-bottom: 2rem;
  text-align: center;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.ui-table-wrap) :deep(.knowledge-chunks-table) {
  min-width: 960px;
}

:where(.knowledge-chunks-table-head):is(.knowledge-chunks-table-head) {
  width: 48px;
}

:where(.knowledge-chunks-table-head-2):is(.knowledge-chunks-table-head-2) {
  width: 70px;
}

:where(.knowledge-chunks-table-head-3):is(.knowledge-chunks-table-head-3) {
  width: 90px;
}

:where(.knowledge-chunks-marker):is(.knowledge-chunks-marker) {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

:where(.knowledge-chunks-circle-help):is(.knowledge-chunks-circle-help) {
  height: 0.875rem;
  width: 0.875rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-chunks-label-4):is(.knowledge-chunks-label-4) {
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 400;
}

:where(.knowledge-chunks-table-head-4):is(.knowledge-chunks-table-head-4) {
  width: 170px;
}

:where(.knowledge-chunks-table-head-5):is(.knowledge-chunks-table-head-5) {
  width: 140px;
  text-align: left;
}

:where(.knowledge-chunks-table-cell):is(.knowledge-chunks-table-cell) {
  max-width: 360px;
  word-break: break-all;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-chunks-table-cell-2):is(.knowledge-chunks-table-cell-2) {
  text-align: right;
}

:where(.knowledge-chunks-row-3):is(.knowledge-chunks-row-3) {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

:where(.knowledge-chunks-pen-square):is(.knowledge-chunks-pen-square) {
  height: 1rem;
  width: 1rem;
}

:where(.knowledge-chunks-button):is(.knowledge-chunks-button) {
  color: hsl(var(--destructive));
}

:where(.knowledge-chunks-button):is(.knowledge-chunks-button):hover {
  color: hsl(var(--destructive));
}

:where(.knowledge-chunks-row-4):is(.knowledge-chunks-row-4) {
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

:where(.knowledge-chunks-row-5):is(.knowledge-chunks-row-5) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.knowledge-chunks-alert-dialog-action):is(.knowledge-chunks-alert-dialog-action) {
  background-color: hsl(var(--destructive));
  color: hsl(var(--destructive-foreground));
}

@media (min-width: 640px) {
  :global(.knowledge-chunks-dialog-content) {
    max-width: 760px;
  }
}

@media (min-width: 1024px) {
  :where(.knowledge-chunks-stack-3):is(.knowledge-chunks-stack-3) {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}
</style>
