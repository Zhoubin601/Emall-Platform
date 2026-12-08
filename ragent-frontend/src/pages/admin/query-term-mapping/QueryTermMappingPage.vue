<script setup lang="ts">
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { Pencil, Plus, RefreshCw, Trash2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button.vue'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table.vue'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select.vue'
import { Badge } from '@/components/ui/badge.vue'
import type { PageResult, QueryTermMapping } from '@/services/queryTermMappingService'
import {
  createQueryTermMapping,
  deleteQueryTermMapping,
  getQueryTermMappingsPage,
  updateQueryTermMapping
} from '@/services/queryTermMappingService'
import { getErrorMessage } from '@/utils/error'
import RelativeTime from '@/components/common/RelativeTime.vue'
const PAGE_SIZE = 10
const MATCH_TYPE_OPTIONS = [
  {
    value: 1,
    label: '精确匹配'
  },
  {
    value: 2,
    label: '前缀匹配'
  },
  {
    value: 3,
    label: '正则匹配'
  },
  {
    value: 4,
    label: '整词匹配'
  }
]
const matchTypeLabel = (type: number) => {
  return MATCH_TYPE_OPTIONS.find((o) => o.value === type)?.label || `类型${type}`
}
const emptyForm = {
  sourceTerm: '',
  targetTerm: '',
  matchType: 1,
  priority: 0,
  enabled: true,
  remark: ''
}
const pageData = shallowRef<PageResult<QueryTermMapping> | null>(null),
  setPageData = refSetter(pageData)
const loading = shallowRef(true),
  setLoading = refSetter(loading)
const deleteTarget = shallowRef<QueryTermMapping | null>(null),
  setDeleteTarget = refSetter(deleteTarget)
const pageNo = shallowRef(1),
  setPageNo = refSetter(pageNo)
const searchKeyword = shallowRef(''),
  setSearchKeyword = refSetter(searchKeyword)
const keyword = shallowRef(''),
  setKeyword = refSetter(keyword)
const dialogState = shallowRef<{
    open: boolean
    mode: 'create' | 'edit'
    item: QueryTermMapping | null
  }>({
    open: false,
    mode: 'create',
    item: null
  }),
  setDialogState = refSetter(dialogState)
const form = shallowRef({ ...emptyForm }),
  setForm = refSetter(form)
const loadData = async (current = pageNo.value, keywordValue = keyword.value) => {
  try {
    setLoading(true)
    const data = await getQueryTermMappingsPage(current, PAGE_SIZE, keywordValue || undefined)
    setPageData(data)
  } catch (error) {
    toast.error(getErrorMessage(error, '加载映射规则失败'))
    console.error(error)
  } finally {
    setLoading(false)
  }
}
const handleSearch = () => {
  setPageNo(1)
  setKeyword(searchKeyword.value.trim())
}
const handleRefresh = () => {
  setPageNo(1)
  loadData(1, keyword.value)
}
const openCreateDialog = () => {
  setDialogState({
    open: true,
    mode: 'create',
    item: null
  })
}
const openEditDialog = (item: QueryTermMapping) => {
  setDialogState({
    open: true,
    mode: 'edit',
    item
  })
}
const handleSubmit = async () => {
  const payload = {
    sourceTerm: form.value.sourceTerm.trim(),
    targetTerm: form.value.targetTerm.trim(),
    matchType: form.value.matchType,
    priority: form.value.priority,
    enabled: form.value.enabled,
    remark: form.value.remark.trim() || null
  }
  if (!payload.sourceTerm) {
    toast.error('请输入原始词')
    return
  }
  if (!payload.targetTerm) {
    toast.error('请输入目标词')
    return
  }
  try {
    if (dialogState.value.mode === 'create') {
      await createQueryTermMapping(payload)
      toast.success('创建成功')
      setPageNo(1)
      await loadData(1, keyword.value)
    } else if (dialogState.value.item) {
      await updateQueryTermMapping(dialogState.value.item.id, payload)
      toast.success('更新成功')
      await loadData(pageNo.value, keyword.value)
    }
    setDialogState({
      open: false,
      mode: 'create',
      item: null
    })
  } catch (error) {
    toast.error(getErrorMessage(error, '保存失败'))
    console.error(error)
  }
}
const handleDelete = async () => {
  if (!deleteTarget.value) return
  try {
    await deleteQueryTermMapping(deleteTarget.value.id)
    toast.success('删除成功')
    setDeleteTarget(null)
    setPageNo(1)
    await loadData(1, keyword.value)
  } catch (error) {
    toast.error(getErrorMessage(error, '删除失败'))
    console.error(error)
  } finally {
    setDeleteTarget(null)
  }
}
const records = computed(() => pageData.value?.records || [])
watchEffectWithCleanup(
  () => {
    loadData()
  },
  () => [loadData]
)
watchEffectWithCleanup(
  () => {
    if (!dialogState.value.open) {
      setForm(emptyForm)
      return
    }
    if (dialogState.value.mode === 'edit' && dialogState.value.item) {
      setForm({
        sourceTerm: dialogState.value.item.sourceTerm || '',
        targetTerm: dialogState.value.item.targetTerm || '',
        matchType: dialogState.value.item.matchType ?? 1,
        priority: dialogState.value.item.priority ?? 0,
        enabled: dialogState.value.item.enabled ?? true,
        remark: dialogState.value.item.remark || ''
      })
      return
    }
    setForm(emptyForm)
  },
  () => [dialogState.value]
)
</script>

<template>
  <div class="admin-page">
    <div class="admin-page-header">
      <div>
        <h1 class="admin-page-title">关键词映射管理</h1>
        <p class="admin-page-subtitle">配置查询归一化的关键词映射规则</p>
      </div>
      <div class="admin-page-actions">
        <Input
          :value="searchKeyword"
          @input="(event) => setSearchKeyword((event.target as HTMLInputElement).value)"
          @keydown="(event) => event.key === 'Enter' && handleSearch()"
          placeholder="搜索原始词/目标词"
          className="query-term-mapping-input"
        />
        <Button variant="outline" @click="handleSearch">搜索</Button>
        <Button variant="outline" @click="handleRefresh"
          ><RefreshCw class="query-term-mapping-refresh-cw" />刷新</Button
        >
        <Button className="admin-primary-gradient" @click="openCreateDialog"
          ><Plus class="query-term-mapping-refresh-cw" />新增映射</Button
        >
      </div>
    </div>

    <Card
      ><CardContent className="query-term-mapping-card-content"
        ><template v-if="loading"
          ><div class="query-term-mapping-section">加载中...</div></template
        ><template v-else
          ><template v-if="records.length === 0"
            ><div class="query-term-mapping-section">
              暂无映射规则，点击上方按钮新增
            </div></template
          ><template v-else
            ><Table className="query-term-mapping-table"
              ><TableHeader
                ><TableRow
                  ><TableHead className="query-term-mapping-table-head">原始词</TableHead
                  ><TableHead className="query-term-mapping-table-head">目标词</TableHead
                  ><TableHead className="query-term-mapping-table-head-2">匹配类型</TableHead
                  ><TableHead className="query-term-mapping-table-head-3">优先级</TableHead
                  ><TableHead className="query-term-mapping-table-head-3">状态</TableHead
                  ><TableHead className="query-term-mapping-table-head-4">备注</TableHead
                  ><TableHead className="query-term-mapping-table-head-5">创建时间</TableHead
                  ><TableHead className="query-term-mapping-table-head-5">更新时间</TableHead
                  ><TableHead className="query-term-mapping-table-head-6">操作</TableHead></TableRow
                ></TableHeader
              ><TableBody
                ><template v-for="item in records" :key="item.id"
                  ><TableRow
                    ><TableCell
                      className="query-term-mapping-table-cell"
                      :title="item.sourceTerm"
                      >{{ item.sourceTerm }}</TableCell
                    ><TableCell className="query-term-mapping-table-cell-2" :title="item.targetTerm">{{
                      item.targetTerm
                    }}</TableCell
                    ><TableCell
                      ><Badge variant="secondary">{{
                        matchTypeLabel(item.matchType)
                      }}</Badge></TableCell
                    ><TableCell>{{ item.priority }}</TableCell
                    ><TableCell
                      ><Badge :variant="item.enabled ? 'default' : 'outline'">{{
                        item.enabled ? '启用' : '禁用'
                      }}</Badge></TableCell
                    ><TableCell
                      className="query-term-mapping-table-cell-3"
                      :title="item.remark || ''"
                      >{{ item.remark || '-' }}</TableCell
                    ><TableCell><RelativeTime :value="item.createTime" /></TableCell
                    ><TableCell><RelativeTime :value="item.updateTime" /></TableCell
                    ><TableCell className="query-term-mapping-table-cell-4"
                      ><div class="query-term-mapping-row">
                        <Button variant="outline" size="sm" @click="() => openEditDialog(item)"
                          ><Pencil class="query-term-mapping-pencil" />编辑</Button
                        >
                        <Button
                          variant="ghost"
                          size="sm"
                          className="query-term-mapping-button"
                          @click="() => setDeleteTarget(item)"
                          ><Trash2 class="query-term-mapping-pencil" />删除</Button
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

    <template v-if="pageData"
      ><div class="query-term-mapping-row-2">
        <span>共 {{ pageData.total }} 条</span>
        <div class="query-term-mapping-row-3">
          <Button
            variant="outline"
            size="sm"
            @click="() => setPageNo((prev) => Math.max(1, prev - 1))"
            :disabled="pageData.current <= 1"
            >上一页</Button
          >
          <span> {{ pageData.current }} / {{ pageData.pages }} </span>
          <Button
            variant="outline"
            size="sm"
            @click="() => setPageNo((prev) => Math.min(pageData?.pages || 1, prev + 1))"
            :disabled="pageData.current >= pageData.pages"
            >下一页</Button
          >
        </div>
      </div></template
    >

    <AlertDialog :open="!!deleteTarget" @update:open="() => setDeleteTarget(null)"
      ><AlertDialogContent
        ><AlertDialogHeader
          ><AlertDialogTitle>确认删除</AlertDialogTitle
          ><AlertDialogDescription
            >删除后该映射规则将不再生效，是否继续？</AlertDialogDescription
          ></AlertDialogHeader
        ><AlertDialogFooter
          ><AlertDialogCancel>取消</AlertDialogCancel
          ><AlertDialogAction
            @click="handleDelete"
            className="query-term-mapping-alert-dialog-action"
            >删除</AlertDialogAction
          ></AlertDialogFooter
        ></AlertDialogContent
      ></AlertDialog
    >

    <Dialog
      :open="dialogState.open"
      @update:open="
        (open) =>
          setDialogState((prev) => ({
            ...prev,
            open,
            item: open ? prev.item : null
          }))
      "
      ><DialogContent className="query-term-mapping-dialog-content"
        ><DialogHeader
          ><DialogTitle>{{
            dialogState.mode === 'create' ? '新增映射规则' : '编辑映射规则'
          }}</DialogTitle
          ><DialogDescription>配置查询归一化的关键词映射</DialogDescription></DialogHeader
        >
        <div class="query-term-mapping-stack">
          <div class="query-term-mapping-stack-2">
            <label class="query-term-mapping-label">原始词 *</label>
            <Input
              :value="form.sourceTerm"
              @input="
                (event) =>
                  setForm((prev) => ({
                    ...prev,
                    sourceTerm: (event.target as HTMLInputElement).value
                  }))
              "
              placeholder="用户输入的原始关键词"
            />
          </div>
          <div class="query-term-mapping-stack-2">
            <label class="query-term-mapping-label">目标词 *</label>
            <Input
              :value="form.targetTerm"
              @input="
                (event) =>
                  setForm((prev) => ({
                    ...prev,
                    targetTerm: (event.target as HTMLInputElement).value
                  }))
              "
              placeholder="归一化后的目标关键词"
            />
          </div>
          <div class="query-term-mapping-grid">
            <div class="query-term-mapping-stack-2">
              <label class="query-term-mapping-label">匹配类型</label>
              <Select
                :modelValue="String(form.matchType)"
                @update:model-value="
                  (value) =>
                    setForm((prev) => ({
                      ...prev,
                      matchType: Number(value)
                    }))
                "
                ><SelectTrigger><SelectValue /></SelectTrigger
                ><SelectContent
                  ><template v-for="opt in MATCH_TYPE_OPTIONS" :key="opt.value"
                    ><SelectItem :value="String(opt.value)">{{ opt.label }}</SelectItem></template
                  ></SelectContent
                ></Select
              >
            </div>
            <div class="query-term-mapping-stack-2">
              <label class="query-term-mapping-label">优先级</label>
              <Input
                type="number"
                :value="form.priority"
                @input="
                  (event) =>
                    setForm((prev) => ({
                      ...prev,
                      priority: Number((event.target as HTMLInputElement).value)
                    }))
                "
                placeholder="数值越小优先级越高"
              />
            </div>
          </div>
          <div class="query-term-mapping-grid">
            <div class="query-term-mapping-stack-2">
              <label class="query-term-mapping-label">启用状态</label>
              <Select
                :modelValue="form.enabled ? 'true' : 'false'"
                @update:model-value="
                  (value) =>
                    setForm((prev) => ({
                      ...prev,
                      enabled: value === 'true'
                    }))
                "
                ><SelectTrigger><SelectValue /></SelectTrigger
                ><SelectContent
                  ><SelectItem value="true">启用</SelectItem
                  ><SelectItem value="false">禁用</SelectItem></SelectContent
                ></Select
              >
            </div>
          </div>
          <div class="query-term-mapping-stack-2">
            <label class="query-term-mapping-label">备注</label>
            <Input
              :value="form.remark"
              @input="
                (event) =>
                  setForm((prev) => ({
                    ...prev,
                    remark: (event.target as HTMLInputElement).value
                  }))
              "
              placeholder="可选备注信息"
            />
          </div>
        </div>
        <DialogFooter
          ><Button
            variant="outline"
            @click="
              () =>
                setDialogState({
                  open: false,
                  mode: 'create',
                  item: null
                })
            "
            >取消</Button
          ><Button @click="handleSubmit">保存</Button></DialogFooter
        ></DialogContent
      ></Dialog
    >
  </div>
</template>

<style scoped>
:where(.query-term-mapping-input):is(.query-term-mapping-input) {
  width: 240px;
}

:where(.query-term-mapping-refresh-cw):is(.query-term-mapping-refresh-cw) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.query-term-mapping-card-content):is(.query-term-mapping-card-content) {
  padding-top: 1.5rem;
}

:where(.query-term-mapping-section):is(.query-term-mapping-section) {
  padding-top: 2rem;
  padding-bottom: 2rem;
  text-align: center;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.ui-table-wrap) :deep(.query-term-mapping-table) {
  min-width: 980px;
}

:where(.query-term-mapping-table-head):is(.query-term-mapping-table-head) {
  width: 170px;
}

:where(.query-term-mapping-table-head-2):is(.query-term-mapping-table-head-2) {
  width: 100px;
}

:where(.query-term-mapping-table-head-3):is(.query-term-mapping-table-head-3) {
  width: 80px;
}

:where(.query-term-mapping-table-head-4):is(.query-term-mapping-table-head-4) {
  width: 180px;
}

:where(.query-term-mapping-table-head-5):is(.query-term-mapping-table-head-5) {
  width: 160px;
}

:where(.query-term-mapping-table-head-6):is(.query-term-mapping-table-head-6) {
  width: 150px;
  text-align: left;
}

:where(.query-term-mapping-table-cell):is(.query-term-mapping-table-cell) {
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

:where(.query-term-mapping-table-cell-2):is(.query-term-mapping-table-cell-2) {
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:where(.query-term-mapping-table-cell-3):is(.query-term-mapping-table-cell-3) {
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.query-term-mapping-table-cell-4):is(.query-term-mapping-table-cell-4) {
  text-align: center;
}

:where(.query-term-mapping-row):is(.query-term-mapping-row) {
  display: flex;
  justify-content: center;
  gap: 0.5rem;
}

:where(.query-term-mapping-pencil):is(.query-term-mapping-pencil) {
  margin-right: 0.125rem;
  height: 1rem;
  width: 1rem;
}

:where(.query-term-mapping-button):is(.query-term-mapping-button) {
  color: hsl(var(--destructive));
}

:where(.query-term-mapping-button):is(.query-term-mapping-button):hover {
  color: hsl(var(--destructive));
}

:where(.query-term-mapping-row-2):is(.query-term-mapping-row-2) {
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

:where(.query-term-mapping-row-3):is(.query-term-mapping-row-3) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.query-term-mapping-alert-dialog-action):is(.query-term-mapping-alert-dialog-action) {
  background-color: hsl(var(--destructive));
  color: hsl(var(--destructive-foreground));
}

:where(.query-term-mapping-stack):is(.query-term-mapping-stack) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:where(.query-term-mapping-stack-2):is(.query-term-mapping-stack-2) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:where(.query-term-mapping-label):is(.query-term-mapping-label) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
}

:where(.query-term-mapping-grid):is(.query-term-mapping-grid) {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

@media (min-width: 640px) {
  :global(.query-term-mapping-dialog-content) {
    max-width: 520px;
  }
}
</style>
