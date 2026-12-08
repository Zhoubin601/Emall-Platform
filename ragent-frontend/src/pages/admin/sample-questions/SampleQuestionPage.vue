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
import { Textarea } from '@/components/ui/textarea.vue'
import type { PageResult, SampleQuestion } from '@/services/sampleQuestionService'
import {
  createSampleQuestion,
  deleteSampleQuestion,
  getSampleQuestionsPage,
  updateSampleQuestion
} from '@/services/sampleQuestionService'
import { getErrorMessage } from '@/utils/error'
import RelativeTime from '@/components/common/RelativeTime.vue'
const PAGE_SIZE = 10
const emptyForm = {
  title: '',
  description: '',
  question: ''
}
const pageData = shallowRef<PageResult<SampleQuestion> | null>(null),
  setPageData = refSetter(pageData)
const loading = shallowRef(true),
  setLoading = refSetter(loading)
const deleteTarget = shallowRef<SampleQuestion | null>(null),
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
    item: SampleQuestion | null
  }>({
    open: false,
    mode: 'create',
    item: null
  }),
  setDialogState = refSetter(dialogState)
const form = shallowRef({ ...emptyForm }),
  setForm = refSetter(form)
const loadQuestions = async (current = pageNo.value, keywordValue = keyword.value) => {
  try {
    setLoading(true)
    const data = await getSampleQuestionsPage(current, PAGE_SIZE, keywordValue || undefined)
    setPageData(data)
  } catch (error) {
    toast.error(getErrorMessage(error, '加载示例问题失败'))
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
  loadQuestions(1, keyword.value)
}
const openCreateDialog = () => {
  setDialogState({
    open: true,
    mode: 'create',
    item: null
  })
}
const openEditDialog = (item: SampleQuestion) => {
  setDialogState({
    open: true,
    mode: 'edit',
    item
  })
}
const handleSubmit = async () => {
  const payload = {
    title: form.value.title.trim() || null,
    description: form.value.description.trim() || null,
    question: form.value.question.trim()
  }
  if (!payload.question) {
    toast.error('请输入示例问题内容')
    return
  }
  try {
    if (dialogState.value.mode === 'create') {
      await createSampleQuestion(payload)
      toast.success('创建成功')
      setPageNo(1)
      await loadQuestions(1, keyword.value)
    } else if (dialogState.value.item) {
      await updateSampleQuestion(dialogState.value.item.id, payload)
      toast.success('更新成功')
      await loadQuestions(pageNo.value, keyword.value)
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
    await deleteSampleQuestion(deleteTarget.value.id)
    toast.success('删除成功')
    setDeleteTarget(null)
    setPageNo(1)
    await loadQuestions(1, keyword.value)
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
    loadQuestions()
  },
  () => [loadQuestions]
)
watchEffectWithCleanup(
  () => {
    if (!dialogState.value.open) {
      setForm(emptyForm)
      return
    }
    if (dialogState.value.mode === 'edit' && dialogState.value.item) {
      setForm({
        title: dialogState.value.item.title || '',
        description: dialogState.value.item.description || '',
        question: dialogState.value.item.question || ''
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
        <h1 class="admin-page-title">示例问题管理</h1>
        <p class="admin-page-subtitle">配置欢迎页的示例问题与推荐问法</p>
      </div>
      <div class="admin-page-actions">
        <Input
          :value="searchKeyword"
          @input="(event) => setSearchKeyword((event.target as HTMLInputElement).value)"
          placeholder="搜索标题/描述/问题"
          className="sample-question-input"
        />
        <Button variant="outline" @click="handleSearch">搜索</Button>
        <Button variant="outline" @click="handleRefresh"
          ><RefreshCw class="sample-question-refresh-cw" />刷新</Button
        >
        <Button className="admin-primary-gradient" @click="openCreateDialog"
          ><Plus class="sample-question-refresh-cw" />新增示例</Button
        >
      </div>
    </div>

    <Card
      ><CardContent className="sample-question-card-content"
        ><template v-if="loading"
          ><div class="sample-question-section">加载中...</div></template
        ><template v-else
          ><template v-if="records.length === 0"
            ><div class="sample-question-section">
              暂无示例问题，点击上方按钮新增
            </div></template
          ><template v-else
            ><Table className="sample-question-table"
              ><TableHeader
                ><TableRow
                  ><TableHead className="sample-question-table-head">标题</TableHead
                  ><TableHead className="sample-question-table-head-2">描述</TableHead><TableHead>示例问题</TableHead
                  ><TableHead className="sample-question-table-head-3">更新时间</TableHead
                  ><TableHead className="sample-question-table-head-4">操作</TableHead></TableRow
                ></TableHeader
              ><TableBody
                ><template v-for="item in records" :key="item.id"
                  ><TableRow
                    ><TableCell
                      className="sample-question-table-cell"
                      :title="item.title || ''"
                      >{{ item.title || '-' }}</TableCell
                    ><TableCell
                      className="sample-question-table-cell-2"
                      :title="item.description || ''"
                      >{{ item.description || '-' }}</TableCell
                    ><TableCell className="sample-question-table-cell-3" :title="item.question">{{
                      item.question
                    }}</TableCell
                    ><TableCell className="sample-question-table-cell-4"
                      ><RelativeTime :value="item.updateTime || item.createTime" /></TableCell
                    ><TableCell className="sample-question-table-cell-5"
                      ><div class="sample-question-row">
                        <Button variant="outline" size="sm" @click="() => openEditDialog(item)"
                          ><Pencil class="sample-question-pencil" />编辑</Button
                        >
                        <Button
                          variant="ghost"
                          size="sm"
                          className="sample-question-button"
                          @click="() => setDeleteTarget(item)"
                          ><Trash2 class="sample-question-pencil" />删除</Button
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
      ><div class="sample-question-row-2">
        <span>共 {{ pageData.total }} 条</span>
        <div class="sample-question-row-3">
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
            >删除后该示例问题将不会出现在欢迎页，是否继续？</AlertDialogDescription
          ></AlertDialogHeader
        ><AlertDialogFooter
          ><AlertDialogCancel>取消</AlertDialogCancel
          ><AlertDialogAction
            @click="handleDelete"
            className="sample-question-alert-dialog-action"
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
      ><DialogContent className="sample-question-dialog-content"
        ><DialogHeader
          ><DialogTitle>{{
            dialogState.mode === 'create' ? '新增示例问题' : '编辑示例问题'
          }}</DialogTitle
          ><DialogDescription>配置欢迎页的示例问题和推荐问法</DialogDescription></DialogHeader
        >
        <div class="sample-question-stack">
          <div class="sample-question-stack-2">
            <label class="sample-question-label">标题</label>
            <Input
              :value="form.title"
              @input="
                (event) =>
                  setForm((prev) => ({
                    ...prev,
                    title: (event.target as HTMLInputElement).value
                  }))
              "
              placeholder="例如：任务拆解"
            />
          </div>
          <div class="sample-question-stack-2">
            <label class="sample-question-label">描述</label>
            <Input
              :value="form.description"
              @input="
                (event) =>
                  setForm((prev) => ({
                    ...prev,
                    description: (event.target as HTMLInputElement).value
                  }))
              "
              placeholder="例如：把目标拆成可执行步骤与优先级"
            />
          </div>
          <div class="sample-question-stack-2">
            <label class="sample-question-label">示例问题</label>
            <Textarea
              :value="form.question"
              @input="
                (event) =>
                  setForm((prev) => ({
                    ...prev,
                    question: (event.target as HTMLInputElement).value
                  }))
              "
              placeholder="请输入示例问题内容"
              className="sample-question-textarea"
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
:where(.sample-question-input):is(.sample-question-input) {
  width: 240px;
}

:where(.sample-question-refresh-cw):is(.sample-question-refresh-cw) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.sample-question-card-content):is(.sample-question-card-content) {
  padding-top: 1.5rem;
}

:where(.sample-question-section):is(.sample-question-section) {
  padding-top: 2rem;
  padding-bottom: 2rem;
  text-align: center;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.ui-table-wrap) :deep(.sample-question-table) {
  min-width: 860px;
}

:where(.sample-question-table-head):is(.sample-question-table-head) {
  width: 180px;
}

:where(.sample-question-table-head-2):is(.sample-question-table-head-2) {
  width: 220px;
}

:where(.sample-question-table-head-3):is(.sample-question-table-head-3) {
  width: 170px;
}

:where(.sample-question-table-head-4):is(.sample-question-table-head-4) {
  width: 140px;
  text-align: left;
}

:where(.sample-question-table-cell):is(.sample-question-table-cell) {
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

:where(.sample-question-table-cell-2):is(.sample-question-table-cell-2) {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:where(.sample-question-table-cell-3):is(.sample-question-table-cell-3) {
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:where(.sample-question-table-cell-4):is(.sample-question-table-cell-4) {
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.sample-question-table-cell-5):is(.sample-question-table-cell-5) {
  text-align: center;
}

:where(.sample-question-row):is(.sample-question-row) {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

:where(.sample-question-pencil):is(.sample-question-pencil) {
  margin-right: 0.125rem;
  height: 1rem;
  width: 1rem;
}

:where(.sample-question-button):is(.sample-question-button) {
  color: hsl(var(--destructive));
}

:where(.sample-question-button):is(.sample-question-button):hover {
  color: hsl(var(--destructive));
}

:where(.sample-question-row-2):is(.sample-question-row-2) {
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

:where(.sample-question-row-3):is(.sample-question-row-3) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.sample-question-alert-dialog-action):is(.sample-question-alert-dialog-action) {
  background-color: hsl(var(--destructive));
  color: hsl(var(--destructive-foreground));
}

:where(.sample-question-stack):is(.sample-question-stack) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:where(.sample-question-stack-2):is(.sample-question-stack-2) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:where(.sample-question-label):is(.sample-question-label) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
}

:where(.sample-question-textarea):is(.sample-question-textarea) {
  min-height: 120px;
}

@media (min-width: 640px) {
  :global(.sample-question-dialog-content) {
    max-width: 520px;
  }
}
</style>
