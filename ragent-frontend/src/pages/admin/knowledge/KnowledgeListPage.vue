<script setup lang="ts">
import { clearFocusOnDialogClose } from './dialogFocus'
defineOptions({
  name: 'KnowledgeListPage',
  inheritAttrs: false
})
import { computed, shallowRef } from 'vue'
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import {
  Database,
  FileBarChart,
  FolderOpen,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Trash2
} from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { useRoute, useRouter } from 'vue-router'
import { Button } from '@/components/ui/button.vue'
import RelativeTime from '@/components/common/RelativeTime.vue'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table.vue'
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
import { Card, CardContent } from '@/components/ui/card.vue'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog.vue'
import { Input } from '@/components/ui/input.vue'
import type { KnowledgeBase, PageResult } from '@/services/knowledgeService'
import {
  deleteKnowledgeBase,
  getKnowledgeBasesPage,
  renameKnowledgeBase
} from '@/services/knowledgeService'
import { CreateKnowledgeBaseDialog } from './CreateKnowledgeBaseDialog.vue'
import { getErrorMessage } from '@/utils/error'
import { cn } from '@/lib/utils'
const PAGE_SIZE = 10
const STATS_PAGE_SIZE = 200
const router = useRouter()
const route = useRoute()
const nameFromQuery = computed(
  () => (Array.isArray(route.query.name) ? route.query.name[0] : route.query.name) || ''
)
const pageData = shallowRef<PageResult<KnowledgeBase> | null>(null),
  setPageData = refSetter(pageData)
const loading = shallowRef(true),
  setLoading = refSetter(loading)
const deleteTarget = shallowRef<KnowledgeBase | null>(null),
  setDeleteTarget = refSetter(deleteTarget)
const createDialogOpen = shallowRef(false),
  setCreateDialogOpen = refSetter(createDialogOpen)
const searchName = shallowRef(nameFromQuery.value),
  setSearchName = refSetter(searchName)
const keyword = shallowRef(nameFromQuery.value),
  setKeyword = refSetter(keyword)
const pageNo = shallowRef(1),
  setPageNo = refSetter(pageNo)
const renameDialog = shallowRef<{
    open: boolean
    kb: KnowledgeBase | null
  }>({
    open: false,
    kb: null
  }),
  setRenameDialog = refSetter(renameDialog)
const renameValue = shallowRef(''),
  setRenameValue = refSetter(renameValue)
const stats = shallowRef({
    totalCount: 0,
    documentCount: 0,
    activeCount: 0,
    creatorCount: 0
  }),
  setStats = refSetter(stats)
const statsLoading = shallowRef(true),
  setStatsLoading = refSetter(statsLoading)
const statsRequestId = shallowRef(0)
const knowledgeBases = computed(() => pageData.value?.records || [])
const loadKnowledgeBases = async (current = pageNo.value, name = keyword.value) => {
  try {
    setLoading(true)
    const data = await getKnowledgeBasesPage(current, PAGE_SIZE, name || undefined)
    setPageData(data)
  } catch (error) {
    toast.error(getErrorMessage(error, '加载知识库列表失败'))
    console.error(error)
  } finally {
    setLoading(false)
  }
}
const loadStats = async (name = keyword.value) => {
  const requestId = ++statsRequestId.value
  const normalized = name.trim()
  setStatsLoading(true)
  try {
    const firstPage = await getKnowledgeBasesPage(1, STATS_PAGE_SIZE, normalized || undefined)
    if (statsRequestId.value !== requestId) return
    let documentTotal = 0
    let activeTotal = 0
    const creatorNames = new Set<string>()
    const addRecords = (records: KnowledgeBase[] = []) => {
      records.forEach((kb) => {
        const docCount = kb.documentCount ?? 0
        documentTotal += docCount
        if (docCount > 0) {
          activeTotal += 1
        }
        if (kb.createdBy) {
          creatorNames.add(kb.createdBy)
        }
      })
    }
    addRecords(firstPage.records || [])
    const totalCount = firstPage.total ?? (firstPage.records?.length || 0)
    const totalPages = firstPage.pages || Math.max(1, Math.ceil(totalCount / STATS_PAGE_SIZE))
    for (let page = 2; page <= totalPages; page += 1) {
      const nextPage = await getKnowledgeBasesPage(page, STATS_PAGE_SIZE, normalized || undefined)
      if (statsRequestId.value !== requestId) return
      addRecords(nextPage.records || [])
    }
    if (statsRequestId.value !== requestId) return
    setStats({
      totalCount,
      documentCount: documentTotal,
      activeCount: activeTotal,
      creatorCount: creatorNames.size
    })
  } catch (error) {
    if (statsRequestId.value !== requestId) return
    console.error(error)
    setStats({
      totalCount: 0,
      documentCount: 0,
      activeCount: 0,
      creatorCount: 0
    })
  } finally {
    if (statsRequestId.value === requestId) {
      setStatsLoading(false)
    }
  }
}
const handleSearch = () => {
  setPageNo(1)
  setKeyword(searchName.value.trim())
}
const handleRefresh = () => {
  setPageNo(1)
  loadKnowledgeBases(1, keyword.value)
  loadStats(keyword.value)
}
const handleDelete = async () => {
  if (!deleteTarget.value) return
  try {
    await deleteKnowledgeBase(deleteTarget.value.id)
    toast.success('删除成功')
    setDeleteTarget(null)
    setPageNo(1)
    await loadKnowledgeBases(1, keyword.value)
    await loadStats(keyword.value)
  } catch (error) {
    toast.error(getErrorMessage(error, '删除失败'))
    console.error(error)
  } finally {
    setDeleteTarget(null)
  }
}
const formatStatValue = (value: number) => {
  if (statsLoading.value) return '--'
  return value.toLocaleString('zh-CN')
}
const getCollectionBadgeClass = (name?: string) => {
  const value = (name || '').toLowerCase()
  if (value.includes('biz')) {
    return 'knowledge-list-get-collection-badge'
  }
  if (value.includes('group')) {
    return 'knowledge-list-get-collection-badge-2'
  }
  return 'knowledge-list-get-collection-badge-3'
}
const handleRename = async () => {
  if (!renameDialog.value.kb) return
  const nextName = renameValue.value.trim()
  if (!nextName) {
    toast.error('请输入知识库名称')
    return
  }
  if (nextName === renameDialog.value.kb.name) {
    setRenameDialog({
      open: false,
      kb: null
    })
    return
  }
  try {
    await renameKnowledgeBase(renameDialog.value.kb.id, nextName)
    toast.success('重命名成功')
    setRenameDialog({
      open: false,
      kb: null
    })
    await loadKnowledgeBases(pageNo.value, keyword.value)
  } catch (error) {
    toast.error(getErrorMessage(error, '重命名失败'))
    console.error(error)
  }
}
watchEffectWithCleanup(
  () => {
    loadKnowledgeBases()
  },
  () => [loadKnowledgeBases]
)
watchEffectWithCleanup(
  () => {
    loadStats(keyword.value)
  },
  () => [keyword.value, loadStats]
)
watchEffectWithCleanup(
  () => {
    const trimmed = nameFromQuery.value.trim()
    if (trimmed !== keyword.value) {
      setSearchName(trimmed)
      setKeyword(trimmed)
      setPageNo(1)
    }
  },
  () => [nameFromQuery.value, keyword.value]
)
watchEffectWithCleanup(
  () => {
    if (renameDialog.value.open) {
      setRenameValue(renameDialog.value.kb?.name || '')
    }
  },
  () => [renameDialog.value]
)
</script>

<template>
  <div class="admin-page">
    <div class="admin-page-header">
      <div>
        <h1 class="admin-page-title">知识库管理</h1>
        <p class="admin-page-subtitle">管理所有知识库及其文档</p>
      </div>
      <div class="admin-page-actions">
        <Input
          :value="searchName"
          :onInput="(event: Event) => setSearchName((event.target as HTMLInputElement).value)"
          placeholder="搜索知识库名称"
          className="knowledge-list-input"
        />
        <Button variant="outline" @click="handleSearch">搜索</Button>
        <Button variant="outline" @click="handleRefresh">
          <RefreshCw class="knowledge-list-refresh-cw" />
          刷新
        </Button>
        <Button className="admin-primary-gradient" @click="() => setCreateDialogOpen(true)">
          <Plus class="knowledge-list-refresh-cw" />
          新建知识库
        </Button>
      </div>
    </div>
    <div class="admin-stat-grid">
      <div
        v-for="item in [
          { label: '知识库', value: stats.totalCount, icon: Database, scope: '全部' },
          { label: '文档数', value: stats.documentCount, icon: FileBarChart, scope: '全部' },
          { label: '含文档知识库', value: stats.activeCount, icon: FolderOpen, scope: '全部' },
          { label: '创建用户数', value: stats.creatorCount, icon: Layers, scope: '全部' }
        ]"
        :key="item.label"
        class="admin-stat-card"
      >
        <div class="knowledge-list-row">
          <div class="admin-stat-icon">
            <component :is="item.icon" class="knowledge-list-component" />
          </div>
          <div>
            <div class="admin-stat-label">{{ item.label }}</div>
            <div class="admin-stat-value">{{ formatStatValue(item.value) }}</div>
          </div>
        </div>
        <span class="admin-stat-scope admin-stat-scope--stamp">{{ item.scope }}</span>
      </div>
    </div>
    <Card>
      <CardContent className="knowledge-list-card-content">
        <template v-if="loading">
          <div class="knowledge-list-section">加载中...</div>
        </template>
        <template v-else>
          <template v-if="knowledgeBases.length === 0">
            <div class="knowledge-list-section">暂无知识库，点击上方按钮创建</div>
          </template>
          <template v-else>
            <Table className="knowledge-list-table">
              <TableHeader>
                <TableRow>
                  <TableHead className="knowledge-list-table-head">名称</TableHead>
                  <TableHead className="knowledge-list-table-head-2">Embedding模型</TableHead>
                  <TableHead className="knowledge-list-input">Collection</TableHead>
                  <TableHead className="knowledge-list-table-head-3">文档数</TableHead>
                  <TableHead className="knowledge-list-table-head-4">负责人</TableHead>
                  <TableHead className="knowledge-list-table-head-5">创建时间</TableHead>
                  <TableHead className="knowledge-list-table-head-5">修改时间</TableHead>
                  <TableHead className="knowledge-list-table-head-6">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="kb in knowledgeBases" :key="kb.id">
                  <TableCell className="knowledge-list-table-cell">
                    <button
                      type="button"
                      class="admin-link knowledge-list-button"
                      @click="
                        () => void router.push({ name: 'KnowledgeDocuments', params: { kbId: kb.id } })
                      "
                      >{{ kb.name }}</button
                    >
                  </TableCell>
                  <TableCell>
                    <template v-if="!kb.embeddingModel">-</template>
                    <span v-else-if="!kb.embeddingModel.includes('-')" class="knowledge-list-label">{{ kb.embeddingModel }}</span>
                    <div v-else class="knowledge-list-stack">
                      <span class="knowledge-list-label-2">{{ kb.embeddingModel.slice(0, kb.embeddingModel.lastIndexOf('-')) }}</span>
                      <span>{{ kb.embeddingModel.slice(kb.embeddingModel.lastIndexOf('-') + 1) }}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <template v-if="kb.collectionName">
                      <Badge
                        variant="outline"
                        :className="cn('knowledge-list-badge', getCollectionBadgeClass(kb.collectionName))"
                        >{{ kb.collectionName }}</Badge
                      >
                    </template>
                    <template v-else> - </template>
                  </TableCell>
                  <TableCell>{{ kb.documentCount ?? '-' }}</TableCell>
                  <TableCell>{{ kb.createdBy || '-' }}</TableCell>
                  <TableCell>
                    <RelativeTime :value="kb.createTime" />
                  </TableCell>
                  <TableCell>
                    <RelativeTime :value="kb.updateTime" />
                  </TableCell>
                  <TableCell className="knowledge-list-table-cell-2">
                    <div class="knowledge-list-row-2">
                      <Button
                        variant="outline"
                        size="sm"
                        @click="
                          () => {
                            setRenameDialog({ open: true, kb })
                          }
                        "
                      >
                        <Pencil class="mr-0.1 knowledge-list-pencil" />
                        编辑
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="knowledge-list-button-2"
                        @click="() => setDeleteTarget(kb)"
                      >
                        <Trash2 class="mr-0.1 knowledge-list-pencil" />
                        删除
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
    <AlertDialog :open="!!deleteTarget" @update:open="() => setDeleteTarget(null)">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>确认删除</AlertDialogTitle>
          <AlertDialogDescription>知识库删除后当前不提供恢复入口。确定要继续吗？</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction @click="handleDelete" className="knowledge-list-alert-dialog-action"
            >删除</AlertDialogAction
          >
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <Dialog
      :open="renameDialog.open"
      :onUpdate:open="(open: boolean) => setRenameDialog({ open, kb: open ? renameDialog.kb : null })"
    >
      <DialogContent
        className="knowledge-list-dialog-content"
        :onOpenAutoFocus="(e: Event) => e.preventDefault()"
        @close-auto-focus="clearFocusOnDialogClose"
      >
        <DialogHeader>
          <DialogTitle>重命名知识库</DialogTitle>
          <DialogDescription>修改知识库名称</DialogDescription>
        </DialogHeader>
        <div class="knowledge-list-stack-2">
          <label class="knowledge-list-label-3">名称</label>
          <Input
            :value="renameValue"
            :onInput="(event: Event) => setRenameValue((event.target as HTMLInputElement).value)"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" @click="() => setRenameDialog({ open: false, kb: null })">取消</Button>
          <Button @click="handleRename">保存</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <template v-if="pageData">
      <div class="knowledge-list-row-3">
        <span>{{ '共 ' }}{{ pageData.total }}{{ ' 条' }}</span>
        <div class="knowledge-list-row-4">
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
    <CreateKnowledgeBaseDialog
      :open="createDialogOpen"
      @openChange="setCreateDialogOpen"
      @success="
        () => {
          setPageNo(1)
          loadKnowledgeBases(1, keyword)
          loadStats(keyword)
        }
      "
    />
  </div>
</template>

<style scoped>
:where(.knowledge-list-get-collection-badge):is(.knowledge-list-get-collection-badge) {
  --tw-border-opacity: 1;
  border-color: rgb(191 219 254 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(239 246 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(29 78 216 / var(--tw-text-opacity, 1));
}

:where(.knowledge-list-get-collection-badge-2):is(.knowledge-list-get-collection-badge-2) {
  --tw-border-opacity: 1;
  border-color: rgb(233 213 255 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(250 245 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(126 34 206 / var(--tw-text-opacity, 1));
}

:where(.knowledge-list-get-collection-badge-3):is(.knowledge-list-get-collection-badge-3) {
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(241 245 249 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:where(.knowledge-list-input):is(.knowledge-list-input) {
  width: 220px;
}

:where(.knowledge-list-refresh-cw):is(.knowledge-list-refresh-cw) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.knowledge-list-row):is(.knowledge-list-row) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

:where(.knowledge-list-component):is(.knowledge-list-component) {
  height: 1.25rem;
  width: 1.25rem;
}

:where(.knowledge-list-card-content):is(.knowledge-list-card-content) {
  padding-top: 1.5rem;
}

:where(.knowledge-list-section):is(.knowledge-list-section) {
  padding-top: 2rem;
  padding-bottom: 2rem;
  text-align: center;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.ui-table-wrap) :deep(.knowledge-list-table) {
  min-width: 980px;
}

:where(.knowledge-list-table-head):is(.knowledge-list-table-head) {
  width: 200px;
}

:where(.knowledge-list-table-head-2):is(.knowledge-list-table-head-2) {
  width: 180px;
}

:where(.knowledge-list-table-head-3):is(.knowledge-list-table-head-3) {
  width: 90px;
}

:where(.knowledge-list-table-head-4):is(.knowledge-list-table-head-4) {
  width: 120px;
}

:where(.knowledge-list-table-head-5):is(.knowledge-list-table-head-5) {
  width: 160px;
}

:where(.knowledge-list-table-head-6):is(.knowledge-list-table-head-6) {
  width: 150px;
  text-align: left;
}

:where(.knowledge-list-table-cell):is(.knowledge-list-table-cell) {
  font-weight: 500;
}

:where(.knowledge-list-button):is(.knowledge-list-button) {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:where(.knowledge-list-label):is(.knowledge-list-label) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:where(.knowledge-list-stack):is(.knowledge-list-stack) {
  display: flex;
  flex-direction: column;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:where(.knowledge-list-label-2):is(.knowledge-list-label-2) {
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:where(.knowledge-list-badge):is(.knowledge-list-badge) {
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.25rem;
  padding-bottom: 0.25rem;
}

:where(.knowledge-list-table-cell-2):is(.knowledge-list-table-cell-2) {
  text-align: center;
}

:where(.knowledge-list-row-2):is(.knowledge-list-row-2) {
  display: flex;
  justify-content: center;
  gap: 0.5rem;
}

:where(.knowledge-list-pencil):is(.knowledge-list-pencil) {
  height: 1rem;
  width: 1rem;
}

:where(.knowledge-list-button-2):is(.knowledge-list-button-2) {
  color: hsl(var(--destructive));
}

:where(.knowledge-list-button-2):is(.knowledge-list-button-2):hover {
  color: hsl(var(--destructive));
}

:where(.knowledge-list-alert-dialog-action):is(.knowledge-list-alert-dialog-action) {
  background-color: hsl(var(--destructive));
  color: hsl(var(--destructive-foreground));
}

:where(.knowledge-list-stack-2):is(.knowledge-list-stack-2) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:where(.knowledge-list-label-3):is(.knowledge-list-label-3) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
}

:where(.knowledge-list-row-3):is(.knowledge-list-row-3) {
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

:where(.knowledge-list-row-4):is(.knowledge-list-row-4) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

@media (min-width: 640px) {
  :global(.knowledge-list-dialog-content) {
    max-width: 420px;
  }
}
</style>
