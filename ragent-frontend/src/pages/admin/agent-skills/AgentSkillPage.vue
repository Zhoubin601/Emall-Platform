<script setup lang="ts">
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { Pencil, Plus, Power, RefreshCw, Trash2 } from 'lucide-vue-next'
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
import { Card, CardContent } from '@/components/ui/card.vue'
import { Input } from '@/components/ui/input.vue'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table.vue'
import RelativeTime from '@/components/common/RelativeTime.vue'
import type { AgentSkill, PageResult } from '@/services/agentSkillService'
import {
  deleteAgentSkill,
  getAgentSkillsPage,
  toggleAgentSkillEnabled
} from '@/services/agentSkillService'
import { getErrorMessage } from '@/utils/error'
const PAGE_SIZE = 10
const router = useRouter()
const pageData = shallowRef<PageResult<AgentSkill> | null>(null),
  setPageData = refSetter(pageData)
const loading = shallowRef(true),
  setLoading = refSetter(loading)
const pageNo = shallowRef(1),
  setPageNo = refSetter(pageNo)
const searchKeyword = shallowRef(''),
  setSearchKeyword = refSetter(searchKeyword)
const keyword = shallowRef(''),
  setKeyword = refSetter(keyword)
const deleteTarget = shallowRef<AgentSkill | null>(null),
  setDeleteTarget = refSetter(deleteTarget)
const disableTarget = shallowRef<AgentSkill | null>(null),
  setDisableTarget = refSetter(disableTarget)
const loadData = async (current = pageNo.value, keywordValue = keyword.value) => {
  try {
    setLoading(true)
    const data = await getAgentSkillsPage(current, PAGE_SIZE, keywordValue || undefined)
    setPageData(data)
  } catch (error) {
    toast.error(getErrorMessage(error, '加载技能失败'))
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
const toggleEnabled = async (item: AgentSkill) => {
  try {
    await toggleAgentSkillEnabled(item.id, !item.enabled)
    toast.success(item.enabled ? `「${item.name}」已停用` : `「${item.name}」已启用`)
    await loadData(pageNo.value, keyword.value)
  } catch (error) {
    toast.error(getErrorMessage(error, '操作失败'))
    console.error(error)
  } finally {
    setDisableTarget(null)
  }
}

// 停用会让它解锁的工具重新直接暴露，带解锁工具的技能停用前先确认
// 停用会让它解锁的工具重新直接暴露，带解锁工具的技能停用前先确认
const handleToggle = (item: AgentSkill) => {
  if (item.enabled && item.toolIds?.length) {
    setDisableTarget(item)
    return
  }
  void toggleEnabled(item)
}
const handleDelete = async () => {
  if (!deleteTarget.value) return
  try {
    await deleteAgentSkill(deleteTarget.value.id)
    toast.success('删除成功')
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
</script>

<template>
  <div class="admin-page">
    <div class="admin-page-header">
      <div>
        <h1 class="admin-page-title">技能管理</h1>
        <p class="admin-page-subtitle">
          技能是写给模型看的办事手册，智能体先看清单再决定要不要展开正文；勾选为解锁项的工具要先加载手册才对模型可见
        </p>
      </div>
      <div class="admin-page-actions">
        <Input
          :value="searchKeyword"
          @input="(event) => setSearchKeyword((event.target as HTMLInputElement).value)"
          @keydown="(event) => event.key === 'Enter' && handleSearch()"
          placeholder="搜索技能名称/标识/场景"
          className="agent-skill-input"
        />
        <Button variant="outline" @click="handleSearch">搜索</Button>
        <Button variant="outline" @click="handleRefresh"
          ><RefreshCw class="agent-skill-refresh-cw" />刷新</Button
        >
        <Button
          className="admin-primary-gradient"
          @click="() => void router.push({ name: 'AgentSkillEdit', params: { skillId: 'new' } })"
          ><Plus class="agent-skill-refresh-cw" />新建技能</Button
        >
      </div>
    </div>

    <Card
      ><CardContent className="agent-skill-card-content"
        ><template v-if="loading"
          ><div class="agent-skill-section">加载中...</div></template
        ><template v-else
          ><template v-if="records.length === 0"
            ><div class="agent-skill-section">
              暂无技能，点击上方按钮新建
            </div></template
          ><template v-else
            ><Table className="agent-skill-table"
              ><TableHeader
                ><TableRow
                  ><TableHead className="agent-skill-table-head">技能名称</TableHead
                  ><TableHead className="agent-skill-table-head-2">技能标识</TableHead
                  ><TableHead className="agent-skill-table-head-3">适用场景</TableHead
                  ><TableHead className="agent-skill-table-head-4">解锁工具</TableHead
                  ><TableHead className="agent-skill-table-head-5">状态</TableHead
                  ><TableHead className="agent-skill-table-head-6">更新时间</TableHead
                  ><TableHead className="agent-skill-table-head-7">操作</TableHead></TableRow
                ></TableHeader
              ><TableBody
                ><template v-for="item in records" :key="item.id"
                  ><TableRow
                    ><TableCell className="agent-skill-table-cell" :title="item.name">{{
                      item.name
                    }}</TableCell
                    ><TableCell className="agent-skill-table-cell-2">{{
                      item.skillCode
                    }}</TableCell
                    ><TableCell
                      className="agent-skill-table-cell-3"
                      :title="item.description"
                      >{{ item.description }}</TableCell
                    ><TableCell
                      ><template v-if="item.toolIds?.length"
                        ><Badge variant="secondary">{{ item.toolIds.length }} 个</Badge></template
                      ><template v-else
                        ><span class="agent-skill-label">纯说明</span></template
                      ></TableCell
                    ><TableCell
                      ><Badge
                        :variant="item.enabled ? 'default' : 'outline'"
                        className="agent-skill-badge"
                        >{{ item.enabled ? '启用' : '停用' }}</Badge
                      ></TableCell
                    ><TableCell><RelativeTime :value="item.updateTime" /></TableCell
                    ><TableCell className="agent-skill-table-cell-4"
                      ><div class="agent-skill-row">
                        <Button
                          variant="outline"
                          size="sm"
                          @click="() => void router.push({ name: 'AgentSkillEdit', params: { skillId: item.id } })"
                          ><Pencil class="agent-skill-pencil" />编辑</Button
                        >
                        <Button variant="ghost" size="sm" @click="() => handleToggle(item)"
                          ><Power class="agent-skill-pencil" />{{
                            item.enabled ? '停用' : '启用'
                          }}</Button
                        >
                        <Button
                          variant="ghost"
                          size="sm"
                          className="agent-skill-button"
                          @click="() => setDeleteTarget(item)"
                          ><Trash2 class="agent-skill-pencil" />删除</Button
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
      ><div class="agent-skill-row-2">
        <span>共 {{ pageData.total }} 条</span>
        <div class="agent-skill-row-3">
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
            >删除后「{{
              deleteTarget?.name
            }}」不再交给模型，它解锁的工具会恢复成直接暴露，是否继续？</AlertDialogDescription
          ></AlertDialogHeader
        ><AlertDialogFooter
          ><AlertDialogCancel>取消</AlertDialogCancel
          ><AlertDialogAction
            @click="handleDelete"
            className="agent-skill-alert-dialog-action"
            >删除</AlertDialogAction
          ></AlertDialogFooter
        ></AlertDialogContent
      ></AlertDialog
    >

    <AlertDialog :open="!!disableTarget" @update:open="() => setDisableTarget(null)"
      ><AlertDialogContent
        ><AlertDialogHeader
          ><AlertDialogTitle>确认停用</AlertDialogTitle
          ><AlertDialogDescription
            >停用后「{{ disableTarget?.name }}」不再交给模型，它解锁的
            {{ disableTarget?.toolIds?.length ?? 0 }}个工具会恢复成直接暴露、不再要求先看手册。
            要关掉这项办理能力本身，请到意图管理停用对应的 MCP
            节点。是否继续？</AlertDialogDescription
          ></AlertDialogHeader
        ><AlertDialogFooter
          ><AlertDialogCancel>取消</AlertDialogCancel
          ><AlertDialogAction @click="() => disableTarget && toggleEnabled(disableTarget)"
            >停用</AlertDialogAction
          ></AlertDialogFooter
        ></AlertDialogContent
      ></AlertDialog
    >
  </div>
</template>

<style scoped>
:where(.agent-skill-input):is(.agent-skill-input) {
  width: 240px;
}

:where(.agent-skill-refresh-cw):is(.agent-skill-refresh-cw) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.agent-skill-card-content):is(.agent-skill-card-content) {
  padding-top: 1.5rem;
}

:where(.agent-skill-section):is(.agent-skill-section) {
  padding-top: 2rem;
  padding-bottom: 2rem;
  text-align: center;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.ui-table-wrap) :deep(.agent-skill-table) {
  min-width: 1020px;
}

:where(.agent-skill-table-head):is(.agent-skill-table-head) {
  width: 200px;
}

:where(.agent-skill-table-head-2):is(.agent-skill-table-head-2) {
  width: 170px;
}

:where(.agent-skill-table-head-3):is(.agent-skill-table-head-3) {
  width: 300px;
}

:where(.agent-skill-table-head-4):is(.agent-skill-table-head-4) {
  width: 110px;
  white-space: nowrap;
}

:where(.agent-skill-table-head-5):is(.agent-skill-table-head-5) {
  width: 80px;
}

:where(.agent-skill-table-head-6):is(.agent-skill-table-head-6) {
  width: 160px;
}

:where(.agent-skill-table-head-7):is(.agent-skill-table-head-7) {
  width: 210px;
  text-align: left;
}

:where(.agent-skill-table-cell):is(.agent-skill-table-cell) {
  max-width: 190px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

:where(.agent-skill-table-cell-2):is(.agent-skill-table-cell-2) {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:where(.agent-skill-table-cell-3):is(.agent-skill-table-cell-3) {
  max-width: 290px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.agent-skill-label):is(.agent-skill-label) {
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.agent-skill-badge):is(.agent-skill-badge) {
  white-space: nowrap;
}

:where(.agent-skill-table-cell-4):is(.agent-skill-table-cell-4) {
  text-align: center;
}

:where(.agent-skill-row):is(.agent-skill-row) {
  display: flex;
  justify-content: center;
  gap: 0.5rem;
}

:where(.agent-skill-pencil):is(.agent-skill-pencil) {
  margin-right: 0.125rem;
  height: 1rem;
  width: 1rem;
}

:where(.agent-skill-button):is(.agent-skill-button) {
  color: hsl(var(--destructive));
}

:where(.agent-skill-button):is(.agent-skill-button):hover {
  color: hsl(var(--destructive));
}

:where(.agent-skill-row-2):is(.agent-skill-row-2) {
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

:where(.agent-skill-row-3):is(.agent-skill-row-3) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.agent-skill-alert-dialog-action):is(.agent-skill-alert-dialog-action) {
  background-color: hsl(var(--destructive));
  color: hsl(var(--destructive-foreground));
}
</style>
