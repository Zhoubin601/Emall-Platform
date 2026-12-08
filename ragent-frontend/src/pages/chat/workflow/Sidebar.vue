<script setup lang="ts">
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { differenceInCalendarDays, isValid } from 'date-fns'
import {
  BookOpen,
  Bot,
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
import Loading from '@/components/common/Loading.vue'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/authStore'
import { useChatStore } from '@/stores/chatStore'
interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}
const componentProps = defineProps<SidebarProps>()
const _store = useChatStore()
const router = useRouter()
const _store2 = useAuthStore()
const query = shallowRef(''),
  setQuery = refSetter(query)
const renamingId = shallowRef<string | null>(null),
  setRenamingId = refSetter(renamingId)
const renameValue = shallowRef(''),
  setRenameValue = refSetter(renameValue)
const deleteTarget = shallowRef<{
    id: string
    title: string
  } | null>(null),
  setDeleteTarget = refSetter(deleteTarget)
const avatarFailed = shallowRef(false),
  setAvatarFailed = refSetter(avatarFailed)
const renameInputRef = shallowRef<HTMLInputElement | null>(null)
const filteredSessions = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  if (!keyword) return _store.sessions
  return _store.sessions.filter((session) => {
    const title = (session.title || '新对话').toLowerCase()
    return title.includes(keyword) || session.id.toLowerCase().includes(keyword)
  })
})
const groupedSessions = computed(() => {
  const now = new Date()
  const groups = new Map<string, typeof filteredSessions.value>()
  const order: string[] = []
  const resolveLabel = (value?: string) => {
    const parsed = value ? new Date(value) : now
    const date = isValid(parsed) ? parsed : now
    const diff = Math.max(0, differenceInCalendarDays(now, date))
    if (diff === 0) return '今天'
    if (diff <= 7) return '7天内'
    if (diff <= 30) return '30天内'
    return '更早'
  }
  filteredSessions.value.forEach((session) => {
    const label = resolveLabel(session.lastTime)
    if (!groups.has(label)) {
      groups.set(label, [])
      order.push(label)
    }
    groups.get(label)?.push(session)
  })
  return order.map((label) => ({
    label,
    items: groups.get(label) || []
  }))
})
const avatarUrl = computed(() => _store2.user?.avatar?.trim())
const showAvatar = computed(() => Boolean(avatarUrl.value) && !avatarFailed.value)
const avatarFallback = computed(() =>
  (_store2.user?.username || _store2.user?.userId || '用户').slice(0, 1).toUpperCase()
)
const startRename = (id: string, title: string) => {
  setRenamingId(id)
  setRenameValue(title || '新对话')
}
const cancelRename = () => {
  setRenamingId(null)
  setRenameValue('')
}
const commitRename = async () => {
  if (!renamingId.value) return
  const nextTitle = renameValue.value.trim()
  if (!nextTitle) {
    cancelRename()
    return
  }
  const currentTitle =
    _store.sessions.find((session) => session.id === renamingId.value)?.title || '新对话'
  if (nextTitle === currentTitle) {
    cancelRename()
    return
  }
  await _store.renameSession(renamingId.value, nextTitle)
  cancelRename()
}
watchEffectWithCleanup(
  () => {
    if (_store.sessions.length === 0) {
      _store.fetchSessions().catch(() => null)
    }
  },
  () => [_store.fetchSessions, _store.sessions.length]
)
watchEffectWithCleanup(
  () => {
    if (renamingId.value) {
      renameInputRef.value?.focus()
      renameInputRef.value?.select()
    }
  },
  () => [renamingId.value]
)
watchEffectWithCleanup(
  () => {
    setAvatarFailed(false)
  },
  () => [_store2.user?.avatar, _store2.user?.userId]
)
function openAdmin() {
  window.open(router.resolve({ name: 'AdminDashboard' }).href, '_blank')
  componentProps.onClose()
}
</script>

<template>
  <div
    :class="
      cn(
        'sidebar-section',
        componentProps.isOpen ? 'sidebar-section-2' : 'sidebar-section-3'
      )
    "
    @click="componentProps.onClose"
  />
  <aside
    :class="
      cn(
        'sidebar-aside',
        componentProps.isOpen ? 'sidebar-aside-2' : 'sidebar-aside-3'
      )
    "
  >
    <div class="sidebar-section-4">
      <div class="sidebar-row">
        <div class="sidebar-section-5">
          <Bot class="sidebar-bot" />
        </div>
        <div class="sidebar-session-font">
          <p class="sidebar-text">Ragent AI 智能体</p>
          <p class="sidebar-text-2">Powered by AI</p>
        </div>
      </div>
    </div>
    <div class="sidebar-stack">
      <div
        class="sidebar-content"
      >
        <span
          aria-hidden="true"
          class="sidebar-marker"
        />
        <span
          aria-hidden="true"
          class="sidebar-marker-2"
        />
        <div class="sidebar-section-6">
          <div class="sidebar-section-7">
            <span class="sidebar-label">快速开始</span>
            <span
              class="sidebar-label-2"
            >
              新内容
            </span>
          </div>
          <button
            type="button"
            class="sidebar-button"
            @click="
              () => {
                _store.createSession().catch(() => null)
                void router.push({ name: 'Chat', params: { sessionId: '' } })
                componentProps.onClose()
              }
            "
          >
            <span
              class="sidebar-label-3"
            >
              <Plus class="sidebar-plus" />
            </span>
            <span class="sidebar-marker-3">
              <span class="sidebar-label-4">新建对话</span>
              <span class="sidebar-label-5">从空白开始</span>
            </span>
          </button>
          <template v-if="_store2.user?.role === 'admin'"
            ><button
              type="button"
              class="sidebar-button-2"
              @click="openAdmin"
            >
              <Settings class="sidebar-settings" />
              管理后台
            </button></template
          >
        </div>
      </div>
      <div
        class="sidebar-section-8"
      >
        <div class="sidebar-section-7">
          <span class="sidebar-label">搜索对话</span>
          <span class="sidebar-label-6">Ctrl / Cmd + K</span>
        </div>
        <div class="sidebar-section-9">
          <div class="sidebar-section-6">
            <Search class="sidebar-search" />
            <input
              :value="query"
              @input="(event) => setQuery((event.target as HTMLInputElement).value)"
              placeholder="搜索对话..."
              class="sidebar-input"
            />
          </div>
        </div>
      </div>
    </div>
    <div class="sidebar-section-10">
      <div class="sidebar-scroll sidebar-content-2">
        <template
          v-if="_store.sessions.length === 0 && (!_store.sessionsLoaded || _store.isLoading)"
          ><div
            class="sidebar-section-11 sidebar-session-font"
          >
            <Loading label="加载会话中" /></div></template
        ><template v-else
          ><template v-if="filteredSessions.length === 0"
            ><div
              class="sidebar-stack-2 sidebar-session-font"
            >
              <MessageSquare class="sidebar-message-square" />
              <p class="sidebar-text-3">暂无对话记录</p>
            </div></template
          ><template v-else
            ><div>
              <template v-for="(group, index) in groupedSessions" :key="group.label"
                ><div :class="cn('sidebar-stack-3', index === 0 ? 'sidebar-section-12' : 'sidebar-section-13')">
                  <p class="sidebar-text-4">
                    {{ group.label }}
                  </p>
                  <template v-for="session in group.items" :key="session.id"
                    ><div
                      :class="
                        cn(
                          'group sidebar-row-2',
                          _store.currentSessionId === session.id
                            ? 'sidebar-section-14'
                            : 'sidebar-section-15'
                        )
                      "
                      role="button"
                      :tabindex="0"
                      @click="
                        () => {
                          if (renamingId === session.id) return
                          if (renamingId) {
                            cancelRename()
                          }
                          _store.selectSession(session.id).catch(() => null)
                          void router.push({ name: 'Chat', params: { sessionId: session.id } })
                          componentProps.onClose()
                        }
                      "
                      @keydown="
                        (event) => {
                          if (event.key === 'Enter') {
                            _store.selectSession(session.id).catch(() => null)
                            void router.push({ name: 'Chat', params: { sessionId: session.id } })
                            componentProps.onClose()
                          }
                        }
                      "
                    >
                      <template v-if="renamingId === session.id"
                        ><input
                          ref="renameInputRef"
                          :value="renameValue"
                          @input="
                            (event) => setRenameValue((event.target as HTMLInputElement).value)
                          "
                          @click="(event) => event.stopPropagation()"
                          @keydown="
                            (event) => {
                              if (event.key === 'Enter') {
                                event.preventDefault()
                                commitRename().catch(() => null)
                              }
                              if (event.key === 'Escape') {
                                event.preventDefault()
                                cancelRename()
                              }
                            }
                          "
                          @blur="
                            () => {
                              commitRename().catch(() => null)
                            }
                          "
                          class="sidebar-input-2" /></template
                      ><template v-else
                        ><span class="sidebar-label-7">
                          {{ session.title || '新对话' }}
                        </span></template
                      >
                      <DropdownMenu
                        ><DropdownMenuTrigger :asChild="true"
                          ><button
                            type="button"
                            :class="
                              cn(
                                'sidebar-button-3',
                                _store.currentSessionId === session.id
                                  ? 'sidebar-button-4'
                                  : 'sidebar-button-5'
                              )
                            "
                            @click="(event) => event.stopPropagation()"
                            aria-label="会话操作"
                          >
                            <MoreHorizontal class="sidebar-plus" /></button></DropdownMenuTrigger
                        ><DropdownMenuContent
                          align="start"
                          className="sidebar-dropdown-menu-content"
                          ><DropdownMenuItem
                            @click="
                              (event: MouseEvent) => {
                                event.stopPropagation()
                                startRename(session.id, session.title || '新对话')
                              }
                            "
                            className="sidebar-dropdown-menu-item"
                            ><Pencil class="sidebar-pencil" />重命名</DropdownMenuItem
                          ><DropdownMenuItem
                            @click="
                              (event: MouseEvent) => {
                                event.stopPropagation()
                                setDeleteTarget({
                                  id: session.id,
                                  title: session.title || '新对话'
                                })
                              }
                            "
                            className="sidebar-dropdown-menu-item-2"
                            ><Trash2 class="sidebar-pencil" />删除</DropdownMenuItem
                          ></DropdownMenuContent
                        ></DropdownMenu
                      >
                    </div></template
                  >
                </div></template
              >
            </div></template
          ></template
        >
      </div>
      <div
        aria-hidden="true"
        class="sidebar-section-16"
      />
    </div>
    <div class="sidebar-section-17">
      <DropdownMenu
        ><DropdownMenuTrigger :asChild="true"
          ><button
            type="button"
            class="sidebar-button-6"
            aria-label="用户菜单"
          >
            <div
              class="sidebar-content-3"
            >
              <template v-if="showAvatar"
                ><img
                  :src="avatarUrl"
                  :alt="_store2.user?.username || _store2.user?.userId || '用户'"
                  class="sidebar-img"
                  @error="() => setAvatarFailed(true)" /></template
              ><template v-else
                ><span class="sidebar-label-8">{{ avatarFallback }}</span></template
              >
            </div>
            <span class="sidebar-label-9">
              {{
                (() => {
                  const fallback = _store2.user?.username || _store2.user?.userId || '用户'
                  return /^\d+$/.test(fallback) ? '用户' : fallback
                })()
              }}
            </span>
            <MoreHorizontal class="sidebar-more-horizontal" /></button></DropdownMenuTrigger
        ><DropdownMenuContent align="start" side="top" :sideOffset="8" className="sidebar-dropdown-menu-content-2"
          ><DropdownMenuItem :asChild="true"
            ><a
              href="https://nageoffer.com/ragent"
              target="_blank"
              rel="noreferrer"
              class="sidebar-a"
            >
              <BookOpen class="sidebar-pencil" />
              官方文档
            </a></DropdownMenuItem
          ><DropdownMenuItem :asChild="true"
            ><a
              href="https://space.bilibili.com/352177376"
              target="_blank"
              rel="noreferrer"
              class="sidebar-a"
            >
              <PlayCircle class="sidebar-pencil" />
              哔哩哔哩
            </a></DropdownMenuItem
          ><DropdownMenuItem
            @click="() => _store2.logout()"
            className="sidebar-dropdown-menu-item-3"
            ><LogOut class="sidebar-pencil" />退出登录</DropdownMenuItem
          ></DropdownMenuContent
        ></DropdownMenu
      >
    </div>
  </aside>
  <AlertDialog
    :open="Boolean(deleteTarget)"
    @update:open="
      (open) => {
        if (!open) {
          setDeleteTarget(null)
        }
      }
    "
    ><AlertDialogContent
      ><AlertDialogHeader
        ><AlertDialogTitle>删除该会话？</AlertDialogTitle
        ><AlertDialogDescription
          >[{{ deleteTarget?.title || '该会话' }}] 将被永久删除，无法恢复。</AlertDialogDescription
        ></AlertDialogHeader
      ><AlertDialogFooter
        ><AlertDialogCancel>取消</AlertDialogCancel
        ><AlertDialogAction
          @click="
            () => {
              if (!deleteTarget) return
              const target = deleteTarget
              const isCurrent = _store.currentSessionId === target.id
              setDeleteTarget(null)
              _store
                .deleteSession(target.id)
                .then(() => {
                  if (isCurrent) {
                    void router.push({ name: 'Chat', params: { sessionId: '' } })
                  }
                })
                .catch(() => null)
            }
          "
          >删除</AlertDialogAction
        ></AlertDialogFooter
      ></AlertDialogContent
    ></AlertDialog
  >
</template>

<style scoped>
.sidebar-session-font {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC",
    "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif;
}

:where(.sidebar-section):is(.sidebar-section) {
  position: fixed;
  inset: 0px;
  z-index: 30;
  background-color: rgb(15 23 42 / 0.3);
  --tw-backdrop-blur: blur(4px);
  -webkit-backdrop-filter: var(--tw-backdrop-blur) var(--tw-backdrop-brightness) var(--tw-backdrop-contrast) var(--tw-backdrop-grayscale) var(--tw-backdrop-hue-rotate) var(--tw-backdrop-invert) var(--tw-backdrop-opacity) var(--tw-backdrop-saturate) var(--tw-backdrop-sepia);
  backdrop-filter: var(--tw-backdrop-blur) var(--tw-backdrop-brightness) var(--tw-backdrop-contrast) var(--tw-backdrop-grayscale) var(--tw-backdrop-hue-rotate) var(--tw-backdrop-invert) var(--tw-backdrop-opacity) var(--tw-backdrop-saturate) var(--tw-backdrop-sepia);
  transition-property: opacity;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.sidebar-section-2):is(.sidebar-section-2) {
  opacity: 1;
}

:where(.sidebar-section-3):is(.sidebar-section-3) {
  pointer-events: none;
  opacity: 0;
}

:where(.sidebar-aside):is(.sidebar-aside) {
  position: fixed;
  left: 0px;
  top: 0px;
  z-index: 40;
  display: flex;
  height: 100vh;
  width: 280px;
  flex-shrink: 0;
  flex-direction: column;
  --tw-bg-opacity: 1;
  background-color: rgb(250 250 250 / var(--tw-bg-opacity, 1));
  padding: 0.75rem;
  transition-property: transform;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.sidebar-aside-2):is(.sidebar-aside-2) {
  --tw-translate-x: 0px;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:where(.sidebar-aside-3):is(.sidebar-aside-3) {
  --tw-translate-x: -100%;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:where(.sidebar-section-4):is(.sidebar-section-4) {
  border-bottom-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(240 240 240 / var(--tw-border-opacity, 1));
  padding-bottom: 0.75rem;
}

:where(.sidebar-row):is(.sidebar-row) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

:where(.sidebar-section-5):is(.sidebar-section-5) {
  display: flex;
  height: 2.5rem;
  width: 2.5rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.5rem;
  --tw-bg-opacity: 1;
  background-color: rgb(59 130 246 / var(--tw-bg-opacity, 1));
}

:where(.sidebar-bot):is(.sidebar-bot) {
  height: 1.25rem;
  width: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(255 255 255 / var(--tw-text-opacity, 1));
}

:where(.sidebar-text):is(.sidebar-text) {
  font-size: 1rem;
  line-height: 1.5rem;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
}

:where(.sidebar-text-2):is(.sidebar-text-2) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
}

:where(.sidebar-stack):is(.sidebar-stack) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:where(.sidebar-stack):is(.sidebar-stack) {
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
}

:where(.sidebar-content):is(.sidebar-content) {
  position: relative;
  overflow: hidden;
  border-radius: 1rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(230 238 246 / var(--tw-border-opacity, 1));
  background-image: linear-gradient(to bottom right, var(--tw-gradient-stops));
  --tw-gradient-from: #F0F9FF var(--tw-gradient-from-position);
  --tw-gradient-stops: var(--tw-gradient-from), #fff var(--tw-gradient-via-position), var(--tw-gradient-to);
  --tw-gradient-to: #FEF3C7 var(--tw-gradient-to-position);
  padding: 0.75rem;
  --tw-shadow: 0 14px 30px rgba(15,23,42,0.08);
  --tw-shadow-colored: 0 14px 30px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.sidebar-marker):is(.sidebar-marker) {
  position: absolute;
  right: -2.5rem;
  top: -2.5rem;
  height: 6rem;
  width: 6rem;
  border-radius: 9999px;
  background-color: rgb(186 230 253 / 0.7);
  --tw-blur: blur(40px);
  filter: var(--tw-blur) var(--tw-brightness) var(--tw-contrast) var(--tw-grayscale) var(--tw-hue-rotate) var(--tw-invert) var(--tw-saturate) var(--tw-sepia) var(--tw-drop-shadow);
}

:where(.sidebar-marker-2):is(.sidebar-marker-2) {
  position: absolute;
  left: -3rem;
  bottom: -2.5rem;
  height: 7rem;
  width: 7rem;
  border-radius: 9999px;
  background-color: rgb(253 230 138 / 0.7);
  --tw-blur: blur(40px);
  filter: var(--tw-blur) var(--tw-brightness) var(--tw-contrast) var(--tw-grayscale) var(--tw-hue-rotate) var(--tw-invert) var(--tw-saturate) var(--tw-sepia) var(--tw-drop-shadow);
}

:where(.sidebar-section-6):is(.sidebar-section-6) {
  position: relative;
}

:where(.sidebar-section-7):is(.sidebar-section-7) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-left: 0.25rem;
  padding-right: 0.25rem;
}

:where(.sidebar-label):is(.sidebar-label) {
  font-size: 11px;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.sidebar-label-2):is(.sidebar-label-2) {
  border-radius: 9999px;
  background-color: rgb(255 255 255 / 0.8);
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-size: 10px;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.sidebar-button):is(.sidebar-button) {
  margin-top: 0.5rem;
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.75rem;
  border-radius: 1rem;
  background-color: rgb(255 255 255 / 0.9);
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
  text-align: left;
  --tw-shadow: 0 10px 20px rgba(15,23,42,0.08);
  --tw-shadow-colored: 0 10px 20px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
  transition-property: all;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.sidebar-button):is(.sidebar-button):hover {
  --tw-translate-y: -1px;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
  --tw-shadow: 0 16px 30px rgba(15,23,42,0.12);
  --tw-shadow-colored: 0 16px 30px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.sidebar-label-3):is(.sidebar-label-3) {
  display: flex;
  height: 2.75rem;
  width: 2.75rem;
  align-items: center;
  justify-content: center;
  border-radius: 1rem;
  background-image: linear-gradient(to bottom right, var(--tw-gradient-stops));
  --tw-gradient-from: #60A5FA var(--tw-gradient-from-position);
  --tw-gradient-stops: var(--tw-gradient-from), var(--tw-gradient-to);
  --tw-gradient-to: #2563EB var(--tw-gradient-to-position);
  --tw-text-opacity: 1;
  color: rgb(255 255 255 / var(--tw-text-opacity, 1));
  --tw-shadow: 0 6px 14px rgba(37,99,235,0.3);
  --tw-shadow-colored: 0 6px 14px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.sidebar-plus):is(.sidebar-plus) {
  height: 1rem;
  width: 1rem;
}

:where(.sidebar-marker-3):is(.sidebar-marker-3) {
  flex: 1 1 0%;
}

:where(.sidebar-label-4):is(.sidebar-label-4) {
  display: block;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(31 41 55 / var(--tw-text-opacity, 1));
}

:where(.sidebar-label-5):is(.sidebar-label-5) {
  display: block;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.sidebar-button-2):is(.sidebar-button-2) {
  margin-top: 0.5rem;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 9999px;
  border-width: 1px;
  border-color: rgb(255 255 255 / 0.8);
  background-color: rgb(255 255 255 / 0.7);
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(29 78 216 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.sidebar-button-2):is(.sidebar-button-2):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
}

:where(.sidebar-settings):is(.sidebar-settings) {
  height: 0.875rem;
  width: 0.875rem;
}

:where(.sidebar-section-8):is(.sidebar-section-8) {
  border-radius: 1rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(230 238 246 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding: 0.75rem;
  --tw-shadow: 0 12px 26px rgba(15,23,42,0.06);
  --tw-shadow-colored: 0 12px 26px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.sidebar-label-6):is(.sidebar-label-6) {
  font-size: 10px;
  --tw-text-opacity: 1;
  color: rgb(203 213 245 / var(--tw-text-opacity, 1));
}

:where(.sidebar-section-9):is(.sidebar-section-9) {
  margin-top: 0.5rem;
}

:where(.sidebar-search):is(.sidebar-search) {
  position: absolute;
  left: 0.75rem;
  top: 50%;
  height: 1rem;
  width: 1rem;
  --tw-translate-y: -50%;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
  --tw-text-opacity: 1;
  color: rgb(156 163 175 / var(--tw-text-opacity, 1));
}

:where(.sidebar-input):is(.sidebar-input) {
  height: 2.5rem;
  width: 100%;
  border-radius: 0.75rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(229 231 235 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
  padding-left: 2.25rem;
  padding-right: 0.75rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(31 41 55 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.sidebar-input):is(.sidebar-input)::placeholder {
  --tw-text-opacity: 1;
  color: rgb(156 163 175 / var(--tw-text-opacity, 1));
}

:where(.sidebar-input):is(.sidebar-input):focus {
  --tw-border-opacity: 1;
  border-color: rgb(147 197 253 / var(--tw-border-opacity, 1));
  outline: 2px solid transparent;
  outline-offset: 2px;
}

:where(.sidebar-section-10):is(.sidebar-section-10) {
  position: relative;
  min-height: 0px;
  flex: 1 1 0%;
}

:where(.sidebar-content-2):is(.sidebar-content-2) {
  height: 100%;
  overflow-y: auto;
}

:where(.sidebar-section-11):is(.sidebar-section-11) {
  display: flex;
  height: 100%;
  align-items: center;
  justify-content: center;
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
}

:where(.sidebar-stack-2):is(.sidebar-stack-2) {
  display: flex;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
}

:where(.sidebar-message-square):is(.sidebar-message-square) {
  height: 4rem;
  width: 4rem;
}

:where(.sidebar-text-3):is(.sidebar-text-3) {
  margin-top: 0.5rem;
  font-size: 14px;
}

:where(.sidebar-stack-3):is(.sidebar-stack-3) {
  display: flex;
  flex-direction: column;
}

:where(.sidebar-section-12):is(.sidebar-section-12) {
  margin-top: 0px;
}

:where(.sidebar-section-13):is(.sidebar-section-13) {
  margin-top: 1rem;
}

:where(.sidebar-text-4):is(.sidebar-text-4) {
  margin-bottom: 0.375rem;
  padding-left: 0.75rem;
  font-size: 12px;
  font-weight: 400;
  line-height: 18px;
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
}

:where(.sidebar-row-2):is(.sidebar-row-2) {
  margin-top: 1px;
  margin-bottom: 1px;
  display: flex;
  min-height: 40px;
  cursor: pointer;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  border-radius: 0.5rem;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  font-size: 14px;
  line-height: 22px;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 200ms;
}

:where(.sidebar-section-14):is(.sidebar-section-14) {
  --tw-bg-opacity: 1;
  background-color: rgb(219 234 254 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
}

:where(.sidebar-section-15):is(.sidebar-section-15) {
  --tw-text-opacity: 1;
  color: rgb(51 51 51 / var(--tw-text-opacity, 1));
}

:where(.sidebar-section-15):is(.sidebar-section-15):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
}

:where(.sidebar-input-2):is(.sidebar-input-2) {
  height: 1.5rem;
  flex: 1 1 0%;
  border-radius: 0.375rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(229 229 229 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  font-size: 14px;
  line-height: 22px;
  --tw-text-opacity: 1;
  color: rgb(51 51 51 / var(--tw-text-opacity, 1));
}

:where(.sidebar-input-2):is(.sidebar-input-2):focus {
  --tw-border-opacity: 1;
  border-color: rgb(37 99 235 / var(--tw-border-opacity, 1));
  outline: 2px solid transparent;
  outline-offset: 2px;
}

:where(.sidebar-label-7):is(.sidebar-label-7) {
  min-width: 0px;
  flex: 1 1 0%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 400;
}

:where(.sidebar-button-3):is(.sidebar-button-3) {
  display: flex;
  height: 1.5rem;
  width: 1.5rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.25rem;
  --tw-text-opacity: 1;
  color: rgb(102 102 102 / var(--tw-text-opacity, 1));
  transition-property: opacity;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.sidebar-button-3):is(.sidebar-button-3):hover {
  background-color: rgba(0,0,0,0.06);
}

:where(.sidebar-button-4):is(.sidebar-button-4) {
  pointer-events: auto;
  --tw-text-opacity: 1;
  color: rgb(37 99 235 / var(--tw-text-opacity, 1));
  opacity: 1;
}

:where(.sidebar-button-5):is(.sidebar-button-5) {
  pointer-events: none;
  opacity: 0;
}

.group:hover :where(.sidebar-button-5):is(.sidebar-button-5) {
  pointer-events: auto;
  opacity: 1;
}

:global(.sidebar-dropdown-menu-content) {
  min-width: 120px;
  border-radius: 0.5rem;
  border-width: 0px;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding: 0px;
  padding-top: 0.25rem;
  padding-bottom: 0.25rem;
  --tw-shadow: 0 4px 16px rgba(0,0,0,0.12);
  --tw-shadow-colored: 0 4px 16px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.sidebar-dropdown-menu-item):is(.sidebar-dropdown-menu-item) {
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  font-size: 14px;
  --tw-text-opacity: 1;
  color: rgb(51 51 51 / var(--tw-text-opacity, 1));
}

:where(.sidebar-dropdown-menu-item):is(.sidebar-dropdown-menu-item):focus {
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(51 51 51 / var(--tw-text-opacity, 1));
}

:where(.sidebar-dropdown-menu-item):is(.sidebar-dropdown-menu-item)[data-highlighted] {
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(51 51 51 / var(--tw-text-opacity, 1));
}

:where(.sidebar-pencil):is(.sidebar-pencil) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.sidebar-dropdown-menu-item-2):is(.sidebar-dropdown-menu-item-2) {
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  font-size: 14px;
  --tw-text-opacity: 1;
  color: rgb(255 77 79 / var(--tw-text-opacity, 1));
}

:where(.sidebar-dropdown-menu-item-2):is(.sidebar-dropdown-menu-item-2):focus {
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(255 77 79 / var(--tw-text-opacity, 1));
}

:where(.sidebar-dropdown-menu-item-2):is(.sidebar-dropdown-menu-item-2)[data-highlighted] {
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(255 77 79 / var(--tw-text-opacity, 1));
}

:where(.sidebar-section-16):is(.sidebar-section-16) {
  pointer-events: none;
  position: absolute;
  left: 0px;
  right: 0px;
  bottom: 0px;
  z-index: 10;
  height: 1.25rem;
  background-image: linear-gradient(to bottom, var(--tw-gradient-stops));
  --tw-gradient-from: transparent var(--tw-gradient-from-position);
  --tw-gradient-stops: var(--tw-gradient-from), var(--tw-gradient-to);
  --tw-gradient-to: #FAFAFA var(--tw-gradient-to-position);
}

:where(.sidebar-section-17):is(.sidebar-section-17) {
  margin-top: auto;
  padding-top: 0.75rem;
}

:where(.sidebar-button-6):is(.sidebar-button-6) {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.5rem;
  padding: 0.5rem;
  text-align: left;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.sidebar-button-6):is(.sidebar-button-6):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(245 245 245 / var(--tw-bg-opacity, 1));
}

:where(.sidebar-button-6):is(.sidebar-button-6)[data-state="open"] {
  --tw-bg-opacity: 1;
  background-color: rgb(238 238 238 / var(--tw-bg-opacity, 1));
}

:where(.sidebar-content-3):is(.sidebar-content-3) {
  display: flex;
  height: 2rem;
  width: 2rem;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 9999px;
  --tw-bg-opacity: 1;
  background-color: rgb(59 130 246 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(255 255 255 / var(--tw-text-opacity, 1));
}

:where(.sidebar-img):is(.sidebar-img) {
  height: 100%;
  width: 100%;
  object-fit: cover;
}

:where(.sidebar-label-8):is(.sidebar-label-8) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
}

:where(.sidebar-label-9):is(.sidebar-label-9) {
  flex: 1 1 0%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
}

:where(.sidebar-more-horizontal):is(.sidebar-more-horizontal) {
  height: 1rem;
  width: 1rem;
  --tw-text-opacity: 1;
  color: rgb(153 153 153 / var(--tw-text-opacity, 1));
}

:global(.sidebar-dropdown-menu-content-2) {
  width: 12rem;
}

:where(.sidebar-a):is(.sidebar-a) {
  display: flex;
  align-items: center;
}

:where(.sidebar-dropdown-menu-item-3):is(.sidebar-dropdown-menu-item-3) {
  --tw-text-opacity: 1;
  color: rgb(225 29 72 / var(--tw-text-opacity, 1));
}

:where(.sidebar-dropdown-menu-item-3):is(.sidebar-dropdown-menu-item-3):focus {
  --tw-text-opacity: 1;
  color: rgb(225 29 72 / var(--tw-text-opacity, 1));
}

@media (min-width: 1024px) {
  :where(.sidebar-section):is(.sidebar-section) {
    display: none;
  }
}

@media (min-width: 1024px) {
  :where(.sidebar-aside):is(.sidebar-aside) {
    position: static;
    height: 100vh;
    --tw-translate-x: 0px;
    transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
  }
}
</style>
