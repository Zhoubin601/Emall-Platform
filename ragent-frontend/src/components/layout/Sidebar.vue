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
import { useNavigate } from '@/router/navigation'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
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
const navigate = useNavigate()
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
const sessionTitleFont =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif'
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
  window.open('/admin', '_blank')
  componentProps.onClose()
}
</script>

<template>
  <div
    :class="
      cn(
        'fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-sm transition-opacity lg:hidden',
        componentProps.isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
      )
    "
    @click="componentProps.onClose"
  />
  <aside
    :class="
      cn(
        'fixed left-0 top-0 z-40 flex h-screen w-[280px] flex-shrink-0 flex-col bg-[#FAFAFA] p-3 transition-transform lg:static lg:h-screen lg:translate-x-0',
        componentProps.isOpen ? 'translate-x-0' : '-translate-x-full'
      )
    "
  >
    <div class="border-b border-[#F0F0F0] pb-3">
      <div class="flex items-center gap-3">
        <div class="flex h-10 w-10 items-center justify-center rounded-lg bg-[#3B82F6]">
          <Bot class="h-5 w-5 text-white" />
        </div>
        <div
          :style="{
            fontFamily: sessionTitleFont
          }"
        >
          <p class="text-base font-semibold text-[#1A1A1A]">Ragent AI 智能体</p>
          <p class="text-xs text-[#999999]">Powered by AI</p>
        </div>
      </div>
    </div>
    <div class="py-3 space-y-4">
      <div
        class="relative overflow-hidden rounded-2xl border border-[#E6EEF6] bg-gradient-to-br from-[#F0F9FF] via-white to-[#FEF3C7] p-3 shadow-[0_14px_30px_rgba(15,23,42,0.08)]"
      >
        <span
          aria-hidden="true"
          class="absolute -right-10 -top-10 h-24 w-24 rounded-full bg-[#BAE6FD]/70 blur-2xl"
        />
        <span
          aria-hidden="true"
          class="absolute -left-12 -bottom-10 h-28 w-28 rounded-full bg-[#FDE68A]/70 blur-2xl"
        />
        <div class="relative">
          <div class="flex items-center justify-between px-1">
            <span class="text-[11px] font-semibold text-[#94A3B8]">快速开始</span>
            <span
              class="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[#2563EB]"
            >
              新内容
            </span>
          </div>
          <button
            type="button"
            class="mt-2 flex w-full items-center gap-3 rounded-2xl bg-white/90 px-4 py-3 text-left shadow-[0_10px_20px_rgba(15,23,42,0.08)] transition-all hover:-translate-y-[1px] hover:shadow-[0_16px_30px_rgba(15,23,42,0.12)]"
            @click="
              () => {
                _store.createSession().catch(() => null)
                navigate('/chat')
                componentProps.onClose()
              }
            "
          >
            <span
              class="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#60A5FA] to-[#2563EB] text-white shadow-[0_6px_14px_rgba(37,99,235,0.3)]"
            >
              <Plus class="h-4 w-4" />
            </span>
            <span class="flex-1">
              <span class="block text-sm font-semibold text-[#1F2937]">新建对话</span>
              <span class="block text-xs text-[#94A3B8]">从空白开始</span>
            </span>
          </button>
          <template v-if="_store2.user?.role === 'admin'"
            ><button
              type="button"
              class="mt-2 inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/70 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-white"
              @click="openAdmin"
            >
              <Settings class="h-3.5 w-3.5" />
              管理后台
            </button></template
          >
        </div>
      </div>
      <div
        class="rounded-2xl border border-[#E6EEF6] bg-white p-3 shadow-[0_12px_26px_rgba(15,23,42,0.06)]"
      >
        <div class="flex items-center justify-between px-1">
          <span class="text-[11px] font-semibold text-[#94A3B8]">搜索对话</span>
          <span class="text-[10px] text-[#CBD5F5]">Ctrl / Cmd + K</span>
        </div>
        <div class="mt-2">
          <div class="relative">
            <Search class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              :value="query"
              @input="(event) => setQuery((event.target as HTMLInputElement).value)"
              placeholder="搜索对话..."
              class="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] pl-9 pr-3 text-sm text-[#1F2937] placeholder:text-[#9CA3AF] focus:border-[#93C5FD] focus:outline-none transition-colors"
            />
          </div>
        </div>
      </div>
    </div>
    <div class="relative flex-1 min-h-0">
      <div class="h-full overflow-y-auto sidebar-scroll">
        <template
          v-if="_store.sessions.length === 0 && (!_store.sessionsLoaded || _store.isLoading)"
          ><div
            class="flex h-full items-center justify-center text-[#999999]"
            :style="{
              fontFamily: sessionTitleFont
            }"
          >
            <Loading label="加载会话中" /></div></template
        ><template v-else
          ><template v-if="filteredSessions.length === 0"
            ><div
              class="flex h-full flex-col items-center justify-center text-[#999999]"
              :style="{
                fontFamily: sessionTitleFont
              }"
            >
              <MessageSquare class="h-16 w-16" />
              <p class="mt-2 text-[14px]">暂无对话记录</p>
            </div></template
          ><template v-else
            ><div>
              <template v-for="(group, index) in groupedSessions" :key="group.label"
                ><div :class="cn('flex flex-col', index === 0 ? 'mt-0' : 'mt-4')">
                  <p class="mb-1.5 pl-3 text-[12px] font-normal leading-[18px] text-[#999999]">
                    {{ group.label }}
                  </p>
                  <template v-for="session in group.items" :key="session.id"
                    ><div
                      :class="
                        cn(
                          'group my-[1px] flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-[14px] leading-[22px] transition-colors duration-200',
                          _store.currentSessionId === session.id
                            ? 'bg-[#DBEAFE] text-[#2563EB]'
                            : 'text-[#333333] hover:bg-[#F5F5F5]'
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
                          navigate(`/chat/${session.id}`)
                          componentProps.onClose()
                        }
                      "
                      @keydown="
                        (event) => {
                          if (event.key === 'Enter') {
                            _store.selectSession(session.id).catch(() => null)
                            navigate(`/chat/${session.id}`)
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
                          class="h-6 flex-1 rounded-md border border-[#E5E5E5] bg-white px-2 text-[14px] leading-[22px] text-[#333333] focus:border-[#2563EB] focus:outline-none" /></template
                      ><template v-else
                        ><span class="min-w-0 flex-1 truncate font-normal">
                          {{ session.title || '新对话' }}
                        </span></template
                      >
                      <DropdownMenu
                        ><DropdownMenuTrigger :asChild="true"
                          ><button
                            type="button"
                            :class="
                              cn(
                                'flex h-6 w-6 items-center justify-center rounded text-[#666666] transition-opacity duration-150 hover:bg-[rgba(0,0,0,0.06)]',
                                _store.currentSessionId === session.id
                                  ? 'pointer-events-auto opacity-100 text-[#2563EB]'
                                  : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100'
                              )
                            "
                            @click="(event) => event.stopPropagation()"
                            aria-label="会话操作"
                          >
                            <MoreHorizontal class="h-4 w-4" /></button></DropdownMenuTrigger
                        ><DropdownMenuContent
                          align="start"
                          className="min-w-[120px] rounded-lg border-0 bg-white p-0 py-1 shadow-[0_4px_16px_rgba(0,0,0,0.12)]"
                          ><DropdownMenuItem
                            @click="
                              (event: MouseEvent) => {
                                event.stopPropagation()
                                startRename(session.id, session.title || '新对话')
                              }
                            "
                            className="px-4 py-2 text-[14px] text-[#333333] focus:bg-[#F5F5F5] focus:text-[#333333] data-[highlighted]:bg-[#F5F5F5] data-[highlighted]:text-[#333333]"
                            ><Pencil class="mr-2 h-4 w-4" />重命名</DropdownMenuItem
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
                            className="px-4 py-2 text-[14px] text-[#FF4D4F] focus:bg-[#F5F5F5] focus:text-[#FF4D4F] data-[highlighted]:bg-[#F5F5F5] data-[highlighted]:text-[#FF4D4F]"
                            ><Trash2 class="mr-2 h-4 w-4" />删除</DropdownMenuItem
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
        class="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-5 bg-gradient-to-b from-transparent to-[#FAFAFA]"
      />
    </div>
    <div class="mt-auto pt-3">
      <DropdownMenu
        ><DropdownMenuTrigger :asChild="true"
          ><button
            type="button"
            class="flex w-full items-center gap-2 rounded-lg p-2 text-left transition-colors hover:bg-[#F5F5F5] data-[state=open]:bg-[#EEEEEE]"
            aria-label="用户菜单"
          >
            <div
              class="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#3B82F6] text-white"
            >
              <template v-if="showAvatar"
                ><img
                  :src="avatarUrl"
                  :alt="_store2.user?.username || _store2.user?.userId || '用户'"
                  class="h-full w-full object-cover"
                  @error="() => setAvatarFailed(true)" /></template
              ><template v-else
                ><span class="text-sm font-medium">{{ avatarFallback }}</span></template
              >
            </div>
            <span class="flex-1 truncate text-sm font-medium text-[#1A1A1A]">
              {{
                (() => {
                  const fallback = _store2.user?.username || _store2.user?.userId || '用户'
                  return /^\d+$/.test(fallback) ? '用户' : fallback
                })()
              }}
            </span>
            <MoreHorizontal class="h-4 w-4 text-[#999999]" /></button></DropdownMenuTrigger
        ><DropdownMenuContent align="start" side="top" :sideOffset="8" className="w-48"
          ><DropdownMenuItem :asChild="true"
            ><a
              href="https://nageoffer.com/ragent"
              target="_blank"
              rel="noreferrer"
              class="flex items-center"
            >
              <BookOpen class="mr-2 h-4 w-4" />
              官方文档
            </a></DropdownMenuItem
          ><DropdownMenuItem :asChild="true"
            ><a
              href="https://space.bilibili.com/352177376"
              target="_blank"
              rel="noreferrer"
              class="flex items-center"
            >
              <PlayCircle class="mr-2 h-4 w-4" />
              哔哩哔哩
            </a></DropdownMenuItem
          ><DropdownMenuItem
            @click="() => _store2.logout()"
            className="text-rose-600 focus:text-rose-600"
            ><LogOut class="mr-2 h-4 w-4" />退出登录</DropdownMenuItem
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
                    navigate('/chat')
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
