<script setup lang="ts">
defineOptions({
  name: 'AgentSidebar',
  inheritAttrs: false
})
import { computed, shallowRef } from 'vue'
import { refSetter, mountEffect, watchEffectWithCleanup } from '@/composables/component'
import {
  BookOpen,
  Check,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  PlayCircle,
  Plus,
  Search,
  Settings,
  Trash2
} from 'lucide-vue-next'
import { useRouter } from 'vue-router'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu.vue'
import { useAuthStore } from '@/stores/authStore'
import { useAgentChatStore } from '@/stores/agentChatStore'
import type { AgentSession } from '@/types/agent'
interface SessionGroup {
  label: string
  items: AgentSession[]
}

/** 待确认的删除动作 单会话与批量共用一个弹窗 */
type DeleteTarget =
  | {
      kind: 'one'
      id: string
      title: string
    }
  | {
      kind: 'batch'
      ids: string[]
    }

/** 会话按最近程度分桶 桶内保持列表原序 无时间的落更早 */
function groupSessions(sessions: AgentSession[]): SessionGroup[] {
  const buckets: Record<string, AgentSession[]> = {
    今天: [],
    昨天: [],
    '7 天内': [],
    更早: []
  }
  const now = new Date()
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  for (const session of sessions) {
    const t = session.lastTime ? new Date(session.lastTime).getTime() : NaN
    const label = Number.isNaN(t)
      ? '更早'
      : t >= dayStart
        ? '今天'
        : t >= dayStart - 864e5
          ? '昨天'
          : t >= dayStart - 7 * 864e5
            ? '7 天内'
            : '更早'
    buckets[label].push(session)
  }
  return Object.entries(buckets)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({
      label,
      items
    }))
}
/** 行上只留标题 全标题/相对时间/轮数收进悬停 tooltip */
function sessionTip(session: AgentSession): string {
  const turns = typeof session.turns === 'number' && session.turns > 0 ? `×${session.turns} 轮` : ''
  return [session.title || '新会话', relTime(session.lastTime), turns].filter(Boolean).join(' · ')
}
function relTime(iso?: string): string {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  const m = Math.floor((Date.now() - t) / 60000)
  if (m < 1) return '刚刚'
  if (m < 60) return `${m} 分钟前`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} 小时前`
  const d = Math.floor(h / 24)
  if (d < 30) return `${d} 天前`
  return new Date(iso).toLocaleDateString()
}
const _store = useAgentChatStore()
const router = useRouter()
const _store2 = useAuthStore()
const selectMode = shallowRef(false),
  setSelectMode = refSetter(selectMode)
const picked = shallowRef<Set<string>>(new Set()),
  setPicked = refSetter(picked)
const editingId = shallowRef<string | null>(null),
  setEditingId = refSetter(editingId)
const draft = shallowRef(''),
  setDraft = refSetter(draft)
const deleteTarget = shallowRef<DeleteTarget | null>(null),
  setDeleteTarget = refSetter(deleteTarget)
/** 哪一行的「…」菜单开着 菜单一开指针就挪到菜单上 行自己收不到 hover 只能记在这 */
const menuId = shallowRef<string | null>(null),
  setMenuId = refSetter(menuId)
const query = shallowRef(''),
  setQuery = refSetter(query)
const avatarFailed = shallowRef(false),
  setAvatarFailed = refSetter(avatarFailed)
const searchRef = shallowRef<HTMLInputElement | null>(null)
const kbdHint = computed(() => (/mac/i.test(navigator.platform) ? '⌘K' : 'Ctrl K'))
const exitSelect = () => {
  setSelectMode(false)
  setPicked(new Set())
}
const togglePick = (id: string) => {
  setPicked((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
}
const openSession = (sessionId: string) => {
  if (sessionId === _store.currentSessionId) return
  _store.loadMessages(sessionId).catch(() => null)
  void router.push({
    name: 'Chat',
    params: {
      sessionId
    }
  })
}
const startRename = (session: AgentSession) => {
  setEditingId(session.id)
  setDraft(session.title || '新会话')
}
const commitRename = (session: AgentSession) => {
  const next = draft.value.trim()
  if (next && next !== (session.title || '')) {
    _store.renameSession(session.id, next).catch(() => null)
  }
  setEditingId(null)
}

// 单删与批量删都在这落地 删到当前会话就退回空白页
const runDelete = () => {
  if (!deleteTarget.value) return
  const ids = deleteTarget.value.kind === 'one' ? [deleteTarget.value.id] : deleteTarget.value.ids
  const hitCurrent = Boolean(_store.currentSessionId && ids.includes(_store.currentSessionId))
  const task =
    deleteTarget.value.kind === 'one'
      ? _store.deleteSession(deleteTarget.value.id)
      : _store.batchDeleteSessions(ids)
  setDeleteTarget(null)
  exitSelect()
  task
    .then(() => {
      if (hitCurrent)
        void router.push({
          name: 'Chat',
          params: {
            sessionId: ''
          }
        })
    })
    .catch(() => null)
}
const username = computed(() => _store2.user?.username || _store2.user?.userId || '用户')
const displayName = computed(() => (/^\d+$/.test(username.value) ? '用户' : username.value))
const avatarUrl = computed(() => _store2.user?.avatar?.trim())
const showAvatar = computed(() => Boolean(avatarUrl.value) && !avatarFailed.value)
const keyword = computed(() => query.value.trim().toLowerCase())
const shown = computed(() =>
  keyword.value
    ? _store.sessions.filter((session) => (session.title || '新会话').toLowerCase().includes(keyword.value))
    : _store.sessions
)
const groups = computed(() => groupSessions(shown.value))
watchEffectWithCleanup(
  () => {
    if (_store.sessions.length === 0 && !_store.sessionsLoaded) {
      _store.loadSessions().catch(() => null)
    }
  },
  () => [_store.loadSessions, _store.sessions.length, _store.sessionsLoaded]
)
watchEffectWithCleanup(
  () => {
    setAvatarFailed(false)
  },
  () => [_store2.user?.avatar, _store2.user?.userId]
)

// ⌘K / Ctrl+K 全局聚焦搜索
mountEffect(() => {
  const onKey = (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      searchRef.value?.focus()
    }
  }
  window.addEventListener('keydown', onKey)
  return () => window.removeEventListener('keydown', onKey)
})
function openAdmin() {
  window.open(router.resolve({ name: 'AdminDashboard' }).href, '_blank')
}
</script>

<template>
  <aside class="agent-rail">
    <div class="agent-quick">
      <button
        type="button"
        class="agent-new-btn"
        @click="
          () => {
            exitSelect()
            _store.startNewChat()
            void router.push({ name: 'Chat', params: { sessionId: '' } })
          }
        "
      >
        <span class="agent-new-icon" aria-hidden="true">
          <Plus class="agent-sidebar-plus" :strokeWidth="2.25" />
        </span>
        <span class="agent-new-text">
          <span class="agent-new-title">新建会话</span>
          <span class="agent-new-sub">从空白开始</span>
        </span>
      </button>
      <template v-if="_store2.user?.role === 'admin'">
        <button
          type="button"
          class="agent-admin-btn"
          @click="openAdmin"
        >
          <Settings class="agent-sidebar-settings" :strokeWidth="2" />
          管理后台
        </button>
      </template>
    </div>
    <div class="agent-search-card">
      <div class="agent-search-head">
        <span class="agent-search-label">搜索会话</span>
        <template v-if="selectMode">
          <button type="button" class="agent-mini-btn" @click="exitSelect">取消</button>
        </template>
        <template v-else>
          <template v-if="_store.sessions.length > 0">
            <button type="button" class="agent-mini-btn" @click="() => setSelectMode(true)">选择</button>
          </template>
        </template>
      </div>
      <div class="agent-search-box">
        <Search class="agent-search-icon agent-sidebar-plus" :strokeWidth="2" aria-hidden="true" />
        <input
          ref="searchRef"
          class="agent-search-input"
          :value="query"
          placeholder="搜索会话..."
          :spellcheck="false"
          :onInput="(event: InputEvent) => setQuery((event.target as HTMLInputElement).value)"
          :onKeydown="
            (event: KeyboardEvent) => {
              if (event.key === 'Escape') {
                setQuery('')
                ;(event.currentTarget as HTMLInputElement).blur()
              }
            }
          "
          aria-label="搜索会话"
        />
        <template v-if="query"> </template>
        <template v-else>
          <span class="agent-search-kbd">{{ kbdHint }}</span>
        </template>
      </div>
    </div>
    <section class="agent-sessions">
      <div class="agent-session-wrap">
        <div class="agent-session-list">
          <template v-if="_store.sessions.length === 0">
            <div class="agent-rail-empty">
              <MessageSquare class="agent-sidebar-message-square" :strokeWidth="1.25" aria-hidden="true" />
              <p>{{
                !_store.sessionsLoaded || _store.isLoadingSessions ? '加载会话中' : '暂无会话记录'
              }}</p>
            </div>
          </template>
          <template v-else>
            <template v-if="shown.length === 0">
              <div class="agent-rail-empty">
                <Search class="agent-sidebar-message-square" :strokeWidth="1.25" aria-hidden="true" />
                <p>无匹配会话</p>
              </div>
            </template>
            <template v-else>
              <template v-for="group in groups" :key="group.label">
                <div class="agent-session-group">{{ group.label }}</div>
                <div
                  v-for="session in group.items"
                  :key="session.id"
                  class="agent-session-item"
                  :data-active="session.id === _store.currentSessionId && !selectMode"
                  :data-picked="picked.has(session.id)"
                  :data-menu="menuId === session.id"
                >
                  <template v-if="selectMode">
                    <button
                      type="button"
                      class="agent-session-btn"
                      @click="() => togglePick(session.id)"
                      :aria-pressed="picked.has(session.id)"
                    >
                      <span class="agent-checkbox" :data-on="picked.has(session.id)" aria-hidden="true">
                        <template v-if="picked.has(session.id)">
                          <Check class="agent-sidebar-check" :strokeWidth="3" />
                        </template>
                      </span>
                      <span class="agent-session-title">{{ session.title || '新会话' }}</span>
                    </button>
                  </template>
                  <template v-else>
                    <template v-if="editingId === session.id">
                      <input
                        class="agent-rename-input"
                        :autofocus="true"
                        :value="draft"
                        :spellcheck="false"
                        :onInput="
                          (event: InputEvent) => setDraft((event.target as HTMLInputElement).value)
                        "
                        @blur="() => setEditingId(null)"
                        :onKeydown="
                          (event: KeyboardEvent) => {
                            if (event.key === 'Enter') commitRename(session)
                            else if (event.key === 'Escape') setEditingId(null)
                          }
                        "
                        aria-label="会话标题"
                      />
                    </template>
                    <template v-else>
                      <button
                        type="button"
                        class="agent-session-btn"
                        @click="() => openSession(session.id)"
                        :title="sessionTip(session)"
                      >
                        <span class="agent-session-title agent-session-title--fade">{{
                          session.title || '新会话'
                        }}</span>
                      </button>
                      <DropdownMenu
                        :onUpdate:open="(open: boolean) => setMenuId(open ? session.id : null)"
                      >
                        <DropdownMenuTrigger :asChild="true">
                          <button type="button" class="agent-item-btn" aria-label="会话操作">
                            <MoreHorizontal class="agent-sidebar-plus" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="agent-sidebar-dropdown-menu-content">
                          <DropdownMenuItem
                            className="agent-sidebar-dropdown-menu-item"
                            @click="() => startRename(session)"
                          >
                            <Pencil class="agent-sidebar-pencil" />
                            重命名
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="agent-sidebar-dropdown-menu-item-2"
                            @click="
                              () =>
                                setDeleteTarget({
                                  kind: 'one',
                                  id: session.id,
                                  title: session.title || '新会话'
                                })
                            "
                          >
                            <Trash2 class="agent-sidebar-pencil" />
                            删除
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </template>
                  </template>
                </div>
              </template>
            </template>
          </template>
        </div>
        <span class="agent-session-fade" aria-hidden="true"></span>
      </div>
      <template v-if="selectMode">
        <div class="agent-select-bar">
          <span class="agent-select-count">{{ '已选 ' }}{{ picked.size }}</span>
          <button
            type="button"
            class="agent-select-del"
            :disabled="picked.size === 0"
            @click="() => setDeleteTarget({ kind: 'batch', ids: [...picked] })"
            >删除选中</button
          >
        </div>
      </template>
    </section>
    <div class="agent-railbase">
      <DropdownMenu>
        <DropdownMenuTrigger :asChild="true">
          <button type="button" class="agent-account" aria-label="用户菜单">
            <span class="agent-avatar">
              <template v-if="showAvatar">
                <img :src="avatarUrl" :alt="displayName" @error="() => setAvatarFailed(true)" />
              </template>
              <template v-else>
                {{ displayName.slice(0, 1).toUpperCase() }}
              </template>
            </span>
            <span class="agent-account-name">{{ displayName }}</span>
            <template v-if="_store2.user?.role === 'admin'">
              <span class="agent-account-role">管理员</span>
            </template>
            <MoreHorizontal class="agent-account-more agent-sidebar-plus" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" side="top" :sideOffset="8" className="agent-sidebar-dropdown-menu-content-2">
          <DropdownMenuItem :asChild="true" className="agent-sidebar-dropdown-menu-item">
            <a href="https://nageoffer.com/ragent" target="_blank" rel="noreferrer">
              <BookOpen class="agent-sidebar-pencil" />
              官方文档
            </a>
          </DropdownMenuItem>
          <DropdownMenuItem :asChild="true" className="agent-sidebar-dropdown-menu-item">
            <a href="https://space.bilibili.com/352177376" target="_blank" rel="noreferrer">
              <PlayCircle class="agent-sidebar-pencil" />
              哔哩哔哩
            </a>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="agent-sidebar-dropdown-menu-item-2"
            @click="() => _store2.logout()"
          >
            <LogOut class="agent-sidebar-pencil" />
            退出登录
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    <AlertDialog
      :open="Boolean(deleteTarget)"
      :onUpdate:open="
        (open: boolean) => {
          if (!open) setDeleteTarget(null)
        }
      "
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{{
            deleteTarget?.kind === 'batch'
              ? `删除选中的 ${deleteTarget.ids.length} 个会话？`
              : '删除该会话？'
          }}</AlertDialogTitle>
          <AlertDialogDescription>{{
            deleteTarget?.kind === 'batch'
              ? '选中的会话及其全部轨迹将被永久删除，无法恢复。'
              : `[${deleteTarget?.kind === 'one' ? deleteTarget.title : '该会话'}] 将被永久删除，无法恢复。`
          }}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="agent-sidebar-alert-dialog-cancel">取消</AlertDialogCancel>
          <AlertDialogAction
            @click="runDelete"
            className="agent-sidebar-alert-dialog-action"
            >删除</AlertDialogAction
          >
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </aside>
</template>

<style scoped>
:where(.agent-sidebar-plus):is(.agent-sidebar-plus) {
  height: 1rem;
  width: 1rem;
}

:where(.agent-sidebar-settings):is(.agent-sidebar-settings) {
  height: 0.875rem;
  width: 0.875rem;
}

:where(.agent-sidebar-message-square):is(.agent-sidebar-message-square) {
  height: 2.5rem;
  width: 2.5rem;
}

:where(.agent-sidebar-check):is(.agent-sidebar-check) {
  height: 0.75rem;
  width: 0.75rem;
}

:global(.agent-sidebar-dropdown-menu-content) {
  min-width: 128px;
  border-radius: 0.75rem;
  padding: 0.25rem;
}

:where(.agent-sidebar-dropdown-menu-item):is(.agent-sidebar-dropdown-menu-item) {
  border-radius: 0.5rem;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  font-size: 13px;
}

:where(.agent-sidebar-pencil):is(.agent-sidebar-pencil) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.agent-sidebar-dropdown-menu-item-2):is(.agent-sidebar-dropdown-menu-item-2) {
  border-radius: 0.5rem;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  font-size: 13px;
  --tw-text-opacity: 1;
  color: rgb(225 29 72 / var(--tw-text-opacity, 1));
}

:where(.agent-sidebar-dropdown-menu-item-2):is(.agent-sidebar-dropdown-menu-item-2):focus {
  --tw-text-opacity: 1;
  color: rgb(225 29 72 / var(--tw-text-opacity, 1));
}

:where(.agent-sidebar-dropdown-menu-item-2):is(.agent-sidebar-dropdown-menu-item-2)[data-highlighted] {
  --tw-text-opacity: 1;
  color: rgb(225 29 72 / var(--tw-text-opacity, 1));
}

:global(.agent-sidebar-dropdown-menu-content-2) {
  width: 12rem;
  border-radius: 0.75rem;
  padding: 0.25rem;
}

:where(.agent-sidebar-alert-dialog-cancel):is(.agent-sidebar-alert-dialog-cancel):focus-visible {
  --tw-ring-opacity: 1;
  --tw-ring-color: rgb(217 119 87 / var(--tw-ring-opacity, 1));
}

:where(.agent-sidebar-alert-dialog-action):is(.agent-sidebar-alert-dialog-action) {
  --tw-bg-opacity: 1;
  background-color: rgb(225 29 72 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(255 255 255 / var(--tw-text-opacity, 1));
}

:where(.agent-sidebar-alert-dialog-action):is(.agent-sidebar-alert-dialog-action):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(190 18 60 / var(--tw-bg-opacity, 1));
}

:where(.agent-sidebar-alert-dialog-action):is(.agent-sidebar-alert-dialog-action):focus-visible {
  --tw-ring-opacity: 1;
  --tw-ring-color: rgb(225 29 72 / var(--tw-ring-opacity, 1));
}
</style>
