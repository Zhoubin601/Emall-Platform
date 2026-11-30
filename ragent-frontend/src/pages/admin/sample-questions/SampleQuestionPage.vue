<script setup lang="ts">
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { Pencil, Plus, RefreshCw, Trash2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import type { PageResult, SampleQuestion } from '@/services/sampleQuestionService'
import {
  createSampleQuestion,
  deleteSampleQuestion,
  getSampleQuestionsPage,
  updateSampleQuestion
} from '@/services/sampleQuestionService'
import { getErrorMessage } from '@/utils/error'
import { RelativeTime } from '@/components/RelativeTime'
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
          className="w-[240px]"
        />
        <Button variant="outline" @click="handleSearch">搜索</Button>
        <Button variant="outline" @click="handleRefresh"
          ><RefreshCw class="w-4 h-4 mr-2" />刷新</Button
        >
        <Button className="admin-primary-gradient" @click="openCreateDialog"
          ><Plus class="w-4 h-4 mr-2" />新增示例</Button
        >
      </div>
    </div>

    <Card
      ><CardContent className="pt-6"
        ><template v-if="loading"
          ><div class="text-center py-8 text-muted-foreground">加载中...</div></template
        ><template v-else
          ><template v-if="records.length === 0"
            ><div class="text-center py-8 text-muted-foreground">
              暂无示例问题，点击上方按钮新增
            </div></template
          ><template v-else
            ><Table className="min-w-[860px]"
              ><TableHeader
                ><TableRow
                  ><TableHead className="w-[180px]">标题</TableHead
                  ><TableHead className="w-[220px]">描述</TableHead><TableHead>示例问题</TableHead
                  ><TableHead className="w-[170px]">更新时间</TableHead
                  ><TableHead className="w-[140px] text-left">操作</TableHead></TableRow
                ></TableHeader
              ><TableBody
                ><template v-for="item in records" :key="item.id"
                  ><TableRow
                    ><TableCell
                      className="font-medium max-w-[160px] truncate"
                      :title="item.title || ''"
                      >{{ item.title || '-' }}</TableCell
                    ><TableCell
                      className="max-w-[200px] truncate"
                      :title="item.description || ''"
                      >{{ item.description || '-' }}</TableCell
                    ><TableCell className="max-w-[360px] truncate" :title="item.question">{{
                      item.question
                    }}</TableCell
                    ><TableCell className="text-muted-foreground"
                      ><RelativeTime :value="item.updateTime || item.createTime" /></TableCell
                    ><TableCell className="text-center"
                      ><div class="flex justify-end gap-2">
                        <Button variant="outline" size="sm" @click="() => openEditDialog(item)"
                          ><Pencil class="w-4 h-4 mr-0.5" />编辑</Button
                        >
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          @click="() => setDeleteTarget(item)"
                          ><Trash2 class="w-4 h-4 mr-0.5" />删除</Button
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
      ><div class="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
        <span>共 {{ pageData.total }} 条</span>
        <div class="flex items-center gap-2">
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
            className="bg-destructive text-destructive-foreground"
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
      ><DialogContent className="sm:max-w-[520px]"
        ><DialogHeader
          ><DialogTitle>{{
            dialogState.mode === 'create' ? '新增示例问题' : '编辑示例问题'
          }}</DialogTitle
          ><DialogDescription>配置欢迎页的示例问题和推荐问法</DialogDescription></DialogHeader
        >
        <div class="space-y-4">
          <div class="space-y-2">
            <label class="text-sm font-medium">标题</label>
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
          <div class="space-y-2">
            <label class="text-sm font-medium">描述</label>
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
          <div class="space-y-2">
            <label class="text-sm font-medium">示例问题</label>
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
              className="min-h-[120px]"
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
