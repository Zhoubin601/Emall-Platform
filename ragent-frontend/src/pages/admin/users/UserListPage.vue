<script setup lang="ts">
defineOptions({
  name: 'UserListPage',
  inheritAttrs: false
})
import { computed, shallowRef } from 'vue'
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { Pencil, Plus, RefreshCw, Trash2, UserPlus } from 'lucide-vue-next'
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
import Avatar from '@/components/common/Avatar.vue'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog.vue'
import { Input } from '@/components/ui/input.vue'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.vue'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table.vue'
import type { PageResult, UserItem, UserCreatePayload, UserUpdatePayload } from '@/services/userService'
import { createUser, deleteUser, getUsersPage, updateUser } from '@/services/userService'
import { getErrorMessage } from '@/utils/error'
import RelativeTime from '@/components/common/RelativeTime.vue'
const PAGE_SIZE = 10
const roleOptions = [
  {
    value: 'admin',
    label: '管理员'
  },
  {
    value: 'user',
    label: '成员'
  }
]
const buildEmptyForm = () => ({
  username: '',
  password: '',
  role: 'user',
  avatar: ''
})
const pageData = shallowRef<PageResult<UserItem> | null>(null),
  setPageData = refSetter(pageData)
const loading = shallowRef(true),
  setLoading = refSetter(loading)
const searchInput = shallowRef(''),
  setSearchInput = refSetter(searchInput)
const keyword = shallowRef(''),
  setKeyword = refSetter(keyword)
const pageNo = shallowRef(1),
  setPageNo = refSetter(pageNo)
const deleteTarget = shallowRef<UserItem | null>(null),
  setDeleteTarget = refSetter(deleteTarget)
const dialogState = shallowRef<{
    open: boolean
    mode: 'create' | 'edit'
    user: UserItem | null
  }>({
    open: false,
    mode: 'create',
    user: null
  }),
  setDialogState = refSetter(dialogState)
const form = shallowRef(buildEmptyForm()),
  setForm = refSetter(form)
const users = computed(() => pageData.value?.records || [])
const loadUsers = async (current = pageNo.value, name = keyword.value) => {
  try {
    setLoading(true)
    const data = await getUsersPage(current, PAGE_SIZE, name || undefined)
    setPageData(data)
  } catch (error) {
    toast.error(getErrorMessage(error, '加载用户列表失败'))
    console.error(error)
  } finally {
    setLoading(false)
  }
}
const handleSearch = () => {
  setPageNo(1)
  setKeyword(searchInput.value.trim())
}
const handleRefresh = () => {
  setPageNo(1)
  loadUsers(1, keyword.value)
}
const handleDelete = async () => {
  if (!deleteTarget.value) return
  try {
    await deleteUser(deleteTarget.value.id)
    toast.success('删除成功')
    setDeleteTarget(null)
    setPageNo(1)
    await loadUsers(1, keyword.value)
  } catch (error) {
    toast.error(getErrorMessage(error, '删除失败'))
    console.error(error)
  } finally {
    setDeleteTarget(null)
  }
}
const openCreateDialog = () => {
  setForm(buildEmptyForm())
  setDialogState({
    open: true,
    mode: 'create',
    user: null
  })
}
const openEditDialog = (user: UserItem) => {
  setForm({
    username: user.username || '',
    password: '',
    role: user.role || 'user',
    avatar: user.avatar || ''
  })
  setDialogState({
    open: true,
    mode: 'edit',
    user
  })
}
const handleSave = async () => {
  const trimmedUsername = form.value.username.trim()
  const trimmedPassword = form.value.password.trim()
  if (!trimmedUsername) {
    toast.error('请输入用户名')
    return
  }
  try {
    if (dialogState.value.mode === 'create') {
      if (!trimmedPassword) {
        toast.error('请输入初始密码')
        return
      }
      const payload: UserCreatePayload = {
        username: trimmedUsername,
        password: trimmedPassword,
        role: form.value.role || 'user',
        avatar: form.value.avatar?.trim() || undefined
      }
      await createUser(payload)
      toast.success('创建成功')
      setPageNo(1)
      await loadUsers(1, keyword.value)
    } else if (dialogState.value.user) {
      const payload: UserUpdatePayload = {
        username: trimmedUsername,
        role: form.value.role || 'user',
        avatar: form.value.avatar?.trim() || undefined,
        password: trimmedPassword || undefined
      }
      await updateUser(dialogState.value.user.id, payload)
      toast.success('更新成功')
      await loadUsers(pageNo.value, keyword.value)
    }
    setDialogState({
      open: false,
      mode: 'create',
      user: null
    })
  } catch (error) {
    toast.error(getErrorMessage(error, '保存失败'))
    console.error(error)
  }
}
const isProtectedAdmin = (user: UserItem) => user.username === 'admin'
watchEffectWithCleanup(
  () => {
    loadUsers()
  },
  () => [loadUsers]
)
</script>

<template>
  <div class="admin-page">
    <div class="admin-page-header">
      <div>
        <h1 class="admin-page-title">用户管理</h1>
        <p class="admin-page-subtitle">管理后台账号与角色权限</p>
      </div>
      <div class="admin-page-actions">
        <Input
          :value="searchInput"
          :onInput="(event: Event) => setSearchInput((event.target as HTMLInputElement).value)"
          placeholder="搜索用户名或角色"
          className="user-list-input"
        />
        <Button variant="outline" @click="handleSearch">搜索</Button>
        <Button variant="outline" @click="handleRefresh">
          <RefreshCw class="user-list-refresh-cw" />
          刷新
        </Button>
        <Button className="admin-primary-gradient" @click="openCreateDialog">
          <UserPlus class="user-list-refresh-cw" />
          新增用户
        </Button>
      </div>
    </div>
    <Card>
      <CardContent className="user-list-card-content">
        <template v-if="loading">
          <div class="user-list-section">加载中...</div>
        </template>
        <template v-else>
          <template v-if="users.length === 0">
            <div class="user-list-section">暂无用户</div>
          </template>
          <template v-else>
            <Table className="user-list-table">
              <TableHeader>
                <TableRow>
                  <TableHead className="user-list-table-head">用户</TableHead>
                  <TableHead className="user-list-table-head-2">角色</TableHead>
                  <TableHead className="user-list-table-head-3">创建时间</TableHead>
                  <TableHead className="user-list-table-head-3">更新时间</TableHead>
                  <TableHead className="user-list-table-head-4">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow v-for="user in users" :key="user.id">
                  <TableCell>
                    <div class="user-list-row">
                      <Avatar
                        :name="user.username || '用户'"
                        :src="user.avatar?.trim() || undefined"
                        className="user-list-avatar"
                      />
                      <div>
                        <div class="user-list-section-2">{{ user.username || '-' }}</div>
                        <template v-if="isProtectedAdmin(user)">
                          <div class="user-list-section-3">默认管理员</div>
                        </template>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge :variant="user.role === 'admin' ? 'default' : 'secondary'">{{
                      user.role === 'admin' ? '管理员' : '成员'
                    }}</Badge>
                  </TableCell>
                  <TableCell>
                    <RelativeTime :value="user.createTime" />
                  </TableCell>
                  <TableCell>
                    <RelativeTime :value="user.updateTime" />
                  </TableCell>
                  <TableCell>
                    <div class="user-list-row-2">
                      <Button
                        variant="outline"
                        size="sm"
                        :disabled="isProtectedAdmin(user)"
                        @click="() => openEditDialog(user)"
                      >
                        <Pencil class="user-list-pencil" />
                        编辑
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="user-list-button"
                        :disabled="isProtectedAdmin(user)"
                        @click="() => setDeleteTarget(user)"
                      >
                        <Trash2 class="user-list-pencil" />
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
          <AlertDialogDescription>此操作将永久删除该用户，无法恢复。确定要继续吗？</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction @click="handleDelete" className="user-list-alert-dialog-action"
            >删除</AlertDialogAction
          >
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <Dialog
      :open="dialogState.open"
      :onUpdate:open="(open: boolean) => setDialogState((prev) => ({ ...prev, open }))"
    >
      <DialogContent className="user-list-dialog-content">
        <DialogHeader>
          <DialogTitle>{{ dialogState.mode === 'create' ? '新增用户' : '编辑用户' }}</DialogTitle>
          <DialogDescription>{{
            dialogState.mode === 'create' ? '配置账号基本信息' : '更新账号信息，密码留空则不修改'
          }}</DialogDescription>
        </DialogHeader>
        <div class="user-list-stack">
          <div class="user-list-stack-2">
            <label class="user-list-label">用户名</label>
            <Input
              :value="form.username"
              :onInput="
                (event: Event) =>
                  setForm((prev) => ({ ...prev, username: (event.target as HTMLInputElement).value }))
              "
              placeholder="请输入用户名"
            />
          </div>
          <div class="user-list-stack-2">
            <label class="user-list-label">密码</label>
            <Input
              type="password"
              :value="form.password"
              :onInput="
                (event: Event) =>
                  setForm((prev) => ({ ...prev, password: (event.target as HTMLInputElement).value }))
              "
              :placeholder="dialogState.mode === 'create' ? '设置初始密码' : '留空则不修改'"
            />
          </div>
          <div class="user-list-stack-2">
            <label class="user-list-label">角色</label>
            <Select
              :modelValue="form.role"
              :onUpdate:modelValue="(value: string) => setForm((prev) => ({ ...prev, role: value }))"
            >
              <SelectTrigger>
                <SelectValue placeholder="请选择角色" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="option in roleOptions" :key="option.value" :value="option.value">{{
                  option.label
                }}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div class="user-list-stack-2">
            <label class="user-list-label">头像</label>
            <Input
              :value="form.avatar"
              :onInput="
                (event: Event) =>
                  setForm((prev) => ({ ...prev, avatar: (event.target as HTMLInputElement).value }))
              "
              placeholder="可选，填写头像 URL"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            @click="() => setDialogState({ open: false, mode: 'create', user: null })"
            >取消</Button
          >
          <Button @click="handleSave">
            <template v-if="dialogState.mode === 'create'">
              <Plus class="user-list-refresh-cw" />
              创建
            </template>
            <template v-else>
              <Pencil class="user-list-refresh-cw" />
              保存
            </template>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <template v-if="pageData">
      <div class="user-list-row-3">
        <span>{{ '共 ' }}{{ pageData.total }}{{ ' 条' }}</span>
        <div class="user-list-row-4">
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
  </div>
</template>

<style scoped>
:where(.user-list-input):is(.user-list-input) {
  width: 220px;
}

:where(.user-list-refresh-cw):is(.user-list-refresh-cw) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.user-list-card-content):is(.user-list-card-content) {
  padding-top: 1.5rem;
}

:where(.user-list-section):is(.user-list-section) {
  padding-top: 2rem;
  padding-bottom: 2rem;
  text-align: center;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.ui-table-wrap) :deep(.user-list-table) {
  min-width: 860px;
}

:where(.user-list-table-head):is(.user-list-table-head) {
  width: 240px;
}

:where(.user-list-table-head-2):is(.user-list-table-head-2) {
  width: 140px;
}

:where(.user-list-table-head-3):is(.user-list-table-head-3) {
  width: 180px;
}

:where(.user-list-table-head-4):is(.user-list-table-head-4) {
  width: 160px;
  text-align: left;
}

:where(.user-list-row):is(.user-list-row) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

:where(.user-list-avatar):is(.user-list-avatar) {
  height: 2.25rem;
  width: 2.25rem;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(238 242 255 / var(--tw-bg-opacity, 1));
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(79 70 229 / var(--tw-text-opacity, 1));
}

:where(.user-list-section-2):is(.user-list-section-2) {
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(15 23 42 / var(--tw-text-opacity, 1));
}

:where(.user-list-section-3):is(.user-list-section-3) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.user-list-row-2):is(.user-list-row-2) {
  display: flex;
  gap: 0.5rem;
}

:where(.user-list-pencil):is(.user-list-pencil) {
  margin-right: 0.125rem;
  height: 1rem;
  width: 1rem;
}

:where(.user-list-button):is(.user-list-button) {
  color: hsl(var(--destructive));
}

:where(.user-list-button):is(.user-list-button):hover {
  color: hsl(var(--destructive));
}

:where(.user-list-alert-dialog-action):is(.user-list-alert-dialog-action) {
  background-color: hsl(var(--destructive));
  color: hsl(var(--destructive-foreground));
}

:where(.user-list-stack):is(.user-list-stack) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.75rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.75rem * var(--tw-space-y-reverse));
}

:where(.user-list-stack-2):is(.user-list-stack-2) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:where(.user-list-label):is(.user-list-label) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
}

:where(.user-list-row-3):is(.user-list-row-3) {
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

:where(.user-list-row-4):is(.user-list-row-4) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

@media (min-width: 640px) {
  :global(.user-list-dialog-content) {
    max-width: 420px;
  }
}
</style>
