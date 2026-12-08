<script setup lang="ts">
defineOptions({
  name: 'AdminLayout',
  inheritAttrs: false
})
import { createVNode, computed, shallowRef } from 'vue'
import { refSetter, watchEffectWithCleanup, resolveElement } from '@/composables/component'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import {
  Bot,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  Database,
  GitBranch,
  Github,
  Layers,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Menu,
  MessageSquare,
  KeyRound,
  Search,
  Share2,
  ShieldCheck,
  Settings,
  Sparkles,
  Upload,
  Users,
  FolderKanban,
  Workflow,
  type LucideIcon
} from 'lucide-vue-next'
import { useAuthStore } from '@/stores/authStore'
import { Button } from '@/components/ui/button.vue'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu.vue'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog.vue'
import { Input } from '@/components/ui/input.vue'
import { GITHUB_REPOSITORY_URL, useGitHubStars } from '@/composables/useGitHubStars'
import { cn } from '@/lib/utils'
import { toast } from 'vue-sonner'
import { changePassword } from '@/services/userService'
import {
  getKnowledgeBases,
  searchKnowledgeDocuments,
  type KnowledgeBase,
  type KnowledgeDocumentSearchItem
} from '@/services/knowledgeService'
import Avatar from '@/components/common/Avatar.vue'
type MenuChild = {
  path: string
  label: string
  icon: LucideIcon
  search?: string
}
type MenuItem = {
  id?: string
  path: string
  label: string
  icon: LucideIcon
  /** 字形本身偏小的图标在这里补一个视觉尺寸修正，跟同栏其余图标找齐 */
  iconClass?: string
  search?: string
  children?: MenuChild[]
}
type MenuGroup = {
  title: string
  items: MenuItem[]
}
const menuGroups: MenuGroup[] = [
  {
    title: '导航',
    items: [
      {
        path: '/admin/dashboard',
        label: 'Dashboard',
        icon: LayoutDashboard
      },
      {
        path: '/admin/agents',
        label: '智能体管理',
        icon: Bot,
        iconClass: 'admin-sidebar__item-icon--optical-lg'
      },
      {
        path: '/admin/agent-skills',
        label: '技能管理',
        icon: Sparkles
      },
      {
        path: '/admin/knowledge',
        label: '知识库管理',
        icon: Database
      },
      {
        path: '/admin/knowledge-graph',
        label: '知识图谱',
        icon: Share2
      },
      {
        id: 'intent',
        path: '/admin/intent-tree',
        label: '意图管理',
        icon: Layers,
        children: [
          {
            path: '/admin/intent-tree',
            label: '意图树配置',
            icon: GitBranch
          },
          {
            path: '/admin/intent-list',
            label: '意图列表',
            icon: ClipboardList
          }
        ]
      },
      {
        id: 'ingestion',
        path: '/admin/ingestion',
        label: '数据通道',
        icon: Upload,
        children: [
          {
            path: '/admin/ingestion',
            label: '流水线管理',
            icon: FolderKanban,
            search: '?tab=pipelines'
          },
          {
            path: '/admin/ingestion',
            label: '流水线任务',
            icon: ClipboardList,
            search: '?tab=tasks'
          }
        ]
      },
      {
        path: '/admin/mappings',
        label: '关键词映射',
        icon: KeyRound
      },
      {
        path: '/admin/traces',
        label: '链路追踪',
        icon: Workflow
      },
      {
        path: '/admin/change-logs',
        label: '审计日志',
        icon: ShieldCheck
      }
    ]
  },
  {
    title: '设置',
    items: [
      {
        path: '/admin/users',
        label: '用户管理',
        icon: Users
      },
      {
        path: '/admin/sample-questions',
        label: '示例问题',
        icon: Lightbulb
      },
      {
        path: '/admin/settings',
        label: '系统设置',
        icon: Settings
      }
    ]
  }
]
const breadcrumbMap: Record<string, string> = {
  dashboard: 'Dashboard',
  agents: '智能体管理',
  'agent-skills': '技能管理',
  knowledge: '知识库管理',
  'knowledge-graph': '知识图谱',
  'intent-tree': '意图树配置',
  'intent-list': '意图列表',
  ingestion: '数据通道',
  traces: '链路追踪',
  'change-logs': '审计日志',
  'sample-questions': '示例问题',
  mappings: '关键词映射',
  settings: '系统设置',
  users: '用户管理'
}
const route = useRoute()
const router = useRouter()
const _store = useAuthStore()
const collapsed = shallowRef(false),
  setCollapsed = refSetter(collapsed)
const passwordOpen = shallowRef(false),
  setPasswordOpen = refSetter(passwordOpen)
const passwordSubmitting = shallowRef(false),
  setPasswordSubmitting = refSetter(passwordSubmitting)
const passwordForm = shallowRef({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  }),
  setPasswordForm = refSetter(passwordForm)
const starCount = useGitHubStars()
const openGroups = shallowRef<Record<string, boolean>>({
    ingestion: true,
    intent: true
  }),
  setOpenGroups = refSetter(openGroups)
const kbQuery = shallowRef(''),
  setKbQuery = refSetter(kbQuery)
const kbOptions = shallowRef<KnowledgeBase[]>([]),
  setKbOptions = refSetter(kbOptions)
const docOptions = shallowRef<KnowledgeDocumentSearchItem[]>([]),
  setDocOptions = refSetter(docOptions)
const searchLoading = shallowRef(false),
  setSearchLoading = refSetter(searchLoading)
const searchFocused = shallowRef(false),
  setSearchFocused = refSetter(searchFocused)
const blurTimeoutRef = shallowRef<number | null>(null)
const searchInputRef = shallowRef<HTMLInputElement | null>(null)
const isDashboardRoute = computed(() => route.path.startsWith('/admin/dashboard'))
// 知识图谱页要沉浸式铺满，去掉内容区内边距与面包屑
const isGraphRoute = computed(() => route.path.startsWith('/admin/knowledge-graph'))
const handleLogout = async () => {
  await _store.logout()
  void router.push({
    name: 'Login'
  })
}
const breadcrumbs = computed(() => {
  const segments = route.path.split('/').filter(Boolean)
  const items: {
    label: string
    to?: string
  }[] = [
    {
      label: '首页',
      to: '/admin/dashboard'
    }
  ]
  if (segments[0] !== 'admin') return items
  const section = segments[1]
  if (section) {
    if (section === 'intent-tree' || section === 'intent-list') {
      items.push({
        label: '意图管理',
        to: '/admin/intent-tree'
      })
      if (section === 'intent-list' && segments.includes('edit')) {
        items.push({
          label: breadcrumbMap[section] || section,
          to: '/admin/intent-list'
        })
        items.push({
          label: '编辑节点'
        })
      } else {
        items.push({
          label: breadcrumbMap[section] || section
        })
      }
    } else {
      items.push({
        label: breadcrumbMap[section] || section,
        to: `/admin/${section}`
      })
    }
  }
  if (section === 'ingestion') {
    const tab = Array.isArray(route.query.tab) ? route.query.tab[0] : route.query.tab
    if (tab === 'tasks') {
      items.push({
        label: '流水线任务'
      })
    } else if (tab === 'pipelines') {
      items.push({
        label: '流水线管理'
      })
    }
  }
  if (section === 'knowledge' && segments.length > 2) {
    items.push({
      label: '文档管理'
    })
  }
  if (section === 'knowledge' && segments.includes('docs')) {
    items.push({
      label: '分块管理'
    })
  }
  if (section === 'traces' && segments.length > 2) {
    items.push({
      label: '链路详情'
    })
  }
  if (section === 'agents' && segments.length > 2) {
    items.push({
      label: '提示词配置'
    })
  }
  return items
})
const avatarUrl = computed(() => _store.user?.avatar?.trim())
const showAvatar = computed(() => Boolean(avatarUrl.value))
const roleLabel = computed(() => (_store.user?.role === 'admin' ? '管理员' : '成员'))
const starLabel = computed(() => {
  if (starCount.value === null) return '--'
  if (starCount.value < 1000) return String(starCount.value)
  const rounded = Math.round((starCount.value / 1000) * 10) / 10
  const text = String(rounded).replace(/\.0$/, '')
  return `${text}k`
})
const isIngestionActive = computed(() => route.path.startsWith('/admin/ingestion'))
const isIntentActive = computed(
  () => route.path.startsWith('/admin/intent-tree') || route.path.startsWith('/admin/intent-list')
)
const handlePasswordSubmit = async () => {
  if (!passwordForm.value.currentPassword || !passwordForm.value.newPassword) {
    toast.error('请输入当前密码和新密码')
    return
  }
  if (passwordForm.value.newPassword !== passwordForm.value.confirmPassword) {
    toast.error('两次输入的新密码不一致')
    return
  }
  try {
    setPasswordSubmitting(true)
    await changePassword({
      currentPassword: passwordForm.value.currentPassword,
      newPassword: passwordForm.value.newPassword
    })
    toast.success('密码已更新')
    setPasswordOpen(false)
    setPasswordForm({
      currentPassword: '',
      newPassword: '',
      confirmPassword: ''
    })
  } catch (error) {
    toast.error((error as Error).message || '修改密码失败')
  } finally {
    setPasswordSubmitting(false)
  }
}
const handleSearchSelect = (kb: KnowledgeBase) => {
  searchInputRef.value?.blur()
  void router.push({
    name: 'KnowledgeDocuments',
    params: {
      kbId: kb.id
    }
  })
  setSearchFocused(false)
  setKbQuery('')
  setKbOptions([])
  setDocOptions([])
}
const handleDocumentSelect = (doc: KnowledgeDocumentSearchItem) => {
  searchInputRef.value?.blur()
  void router.push({
    name: 'KnowledgeChunks',
    params: {
      kbId: doc.kbId,
      docId: doc.id
    }
  })
  setSearchFocused(false)
  setKbQuery('')
  setKbOptions([])
  setDocOptions([])
}
const handleSearchFocus = () => {
  if (blurTimeoutRef.value) {
    window.clearTimeout(blurTimeoutRef.value)
    blurTimeoutRef.value = null
  }
  setSearchFocused(true)
}
const handleSearchBlur = () => {
  if (blurTimeoutRef.value) {
    window.clearTimeout(blurTimeoutRef.value)
  }
  blurTimeoutRef.value = window.setTimeout(() => {
    setSearchFocused(false)
  }, 150)
}
const handleSearchKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Enter') {
    const keyword = kbQuery.value.trim()
    if (kbOptions.value.length > 0) {
      handleSearchSelect(kbOptions.value[0])
      return
    }
    if (docOptions.value.length > 0) {
      handleDocumentSelect(docOptions.value[0])
      return
    }
    if (keyword) {
      searchInputRef.value?.blur()
      void router.push({
        name: 'KnowledgeBases',
        query: {
          name: keyword
        }
      })
      setSearchFocused(false)
      return
    }
  }
  if (event.key === 'Escape') {
    searchInputRef.value?.blur()
    setSearchFocused(false)
  }
}
const isLeafActive = (path: string, search?: string) => {
  if (route.path !== path && !route.path.startsWith(`${path}/`)) {
    return false
  }
  if (search) {
    return route.fullPath.split('#', 1)[0] === path + search
  }
  return true
}
function openChat() {
  window.open(router.resolve({ name: 'Chat' }).href, '_blank')
}

function groupIsActive(item: MenuItem) {
  return item.children?.some(child => isLeafActive(child.path, child.search))
}

function toggleGroup(id?: string) {
  if (id) setOpenGroups(prev => ({ ...prev, [id]: !prev[id] }))
}

const hasQuery = computed(() => kbQuery.value.trim().length > 0)
const showSuggest = computed(() => searchFocused.value && hasQuery.value)
watchEffectWithCleanup(
  () => {
    if (!searchFocused.value) return
    const keyword = kbQuery.value.trim()
    if (!keyword) {
      setKbOptions([])
      setDocOptions([])
      setSearchLoading(false)
      return
    }
    let active = true
    const handle = window.setTimeout(() => {
      setSearchLoading(true)
      Promise.all([getKnowledgeBases(1, 6, keyword), searchKnowledgeDocuments(keyword, 6)])
        .then(([kbData, docData]) => {
          if (!active) return
          setKbOptions(kbData || [])
          setDocOptions(docData || [])
        })
        .catch(() => {
          if (active) {
            setKbOptions([])
            setDocOptions([])
          }
        })
        .finally(() => {
          if (active) {
            setSearchLoading(false)
          }
        })
    }, 200)
    return () => {
      active = false
      window.clearTimeout(handle)
    }
  },
  () => [kbQuery.value, searchFocused.value]
)
watchEffectWithCleanup(
  () => {
    setOpenGroups((prev) => ({
      ...prev,
      ingestion: prev.ingestion || isIngestionActive.value,
      intent: prev.intent || isIntentActive.value
    }))
  },
  () => [isIngestionActive.value, isIntentActive.value]
)
</script>

<template>
  <div class="admin-layout admin-layout-section">
    <aside :class="cn('admin-sidebar', collapsed && 'admin-sidebar--collapsed')">
      <div class="admin-sidebar__brand">
        <div :class="cn('admin-layout-row', collapsed && 'admin-layout-section-2')">
          <div class="admin-sidebar__logo">
            <Bot class="admin-layout-bot" />
          </div>
          <template v-if="!collapsed">
            <div class="admin-layout-section-3">
              <h1 class="admin-sidebar__title">Ragent AI 管理后台</h1>
              <p class="admin-sidebar__subtitle">Knowledge Console</p>
            </div>
          </template>
        </div>
      </div>
      <nav class="admin-layout-nav">
        <div v-for="group in menuGroups" :key="group.title" class="admin-layout-stack">
          <template v-if="!collapsed">
            <p class="admin-sidebar__group-title">{{ group.title }}</p>
          </template>
          <div class="admin-layout-stack-2">
            <template v-for="item in group.items" :key="item.path">
              <RouterLink
                v-if="!item.children?.length"
                :to="item.path"
                :title="collapsed ? item.label : undefined"
                :class="cn('admin-sidebar__item', isLeafActive(item.path, item.search) && 'admin-sidebar__item--active', collapsed && 'admin-layout-section-2')"
              >
                <span :class="cn('admin-sidebar__item-indicator', isLeafActive(item.path, item.search) && 'is-active')" />
                <component :is="item.icon" :class="cn('admin-sidebar__item-icon', item.iconClass)" />
                <span :class="collapsed ? 'admin-layout-accessible-label' : undefined">{{ item.label }}</span>
              </RouterLink>
              <template v-else-if="collapsed">
                <RouterLink
                  v-for="child in item.children"
                  :key="child.label"
                  :to="child.path + (child.search || '')"
                  :title="child.label"
                  :class="cn('admin-sidebar__item', isLeafActive(child.path, child.search) && 'admin-sidebar__item--active', 'admin-layout-section-2')"
                >
                  <span :class="cn('admin-sidebar__item-indicator', isLeafActive(child.path, child.search) && 'is-active')" />
                  <component :is="child.icon" class="admin-sidebar__item-icon" />
                  <span class="admin-layout-accessible-label">{{ child.label }}</span>
                </RouterLink>
              </template>
              <div v-else class="admin-layout-stack-2">
                <button
                  type="button"
                  :class="cn('admin-sidebar__item admin-sidebar__item--group admin-layout-button', groupIsActive(item) && 'admin-sidebar__item--group-active admin-layout-button-2')"
                  @click="toggleGroup(item.id)"
                >
                  <span :class="cn('admin-sidebar__item-indicator', groupIsActive(item) && 'is-group-active')" />
                  <component :is="item.icon" :class="cn('admin-sidebar__item-icon', item.iconClass)" />
                  <span class="admin-layout-label">{{ item.label }}</span>
                  <ChevronDown v-if="openGroups[item.id ?? '']" class="admin-layout-chevron-down" />
                  <ChevronRight v-else class="admin-layout-chevron-down" />
                </button>
                <div v-if="openGroups[item.id ?? '']" class="admin-layout-stack-3">
                  <RouterLink
                    v-for="child in item.children"
                    :key="child.label"
                    :to="child.path + (child.search || '')"
                    :class="cn('admin-sidebar__item admin-layout-router-link', isLeafActive(child.path, child.search) && 'admin-sidebar__item--active')"
                  >
                    <span :class="cn('admin-sidebar__item-indicator', isLeafActive(child.path, child.search) && 'is-active')" />
                    <component :is="child.icon" class="admin-sidebar__item-icon" />
                    <span>{{ child.label }}</span>
                  </RouterLink>
                </div>
              </div>
            </template>
          </div>
        </div>
      </nav>
      <div class="admin-sidebar__footer admin-layout-stack">
        <button type="button" class="admin-sidebar__collapse" @click="() => setCollapsed((prev) => !prev)">
          <template v-if="collapsed">
            <ChevronsRight class="admin-layout-chevrons-right" />
          </template>
          <template v-else>
            <ChevronsLeft class="admin-layout-chevrons-right" />
          </template>
          <template v-if="!collapsed">
            <span>收起侧边栏</span>
          </template>
        </button>
      </div>
    </aside>
    <div
      :class="
        cn(
          'admin-main admin-layout-stack-4',
          isDashboardRoute && 'dashboard-scroll-shell'
        )
      "
    >
      <header class="admin-topbar">
        <div class="admin-topbar-inner">
          <div class="admin-layout-row">
            <Button
              variant="ghost"
              size="icon"
              className="admin-layout-button-3"
              @click="() => setCollapsed((prev) => !prev)"
              aria-label="切换侧边栏"
            >
              <Menu class="admin-layout-menu" />
            </Button>
            <div class="admin-topbar-search">
              <Search
                class="admin-layout-search"
              />
              <Input
                :ref="(element) => (searchInputRef = resolveElement(element))"
                :value="kbQuery"
                :onInput="
                  (event: Event) => {
                    setKbQuery((event.target as HTMLInputElement).value)
                  }
                "
                @focus="handleSearchFocus"
                @blur="handleSearchBlur"
                @keydown="handleSearchKeyDown"
                name="kb-search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                :spellCheck="false"
                placeholder="筛选知识库..."
                className="admin-layout-input"
              />
              <span class="admin-topbar-kbd">Ctrl K</span>
              <template v-if="showSuggest">
                <div
                  class="admin-topbar-suggest"
                  :onMousedown="(event: MouseEvent) => event.preventDefault()"
                >
                  <template v-if="searchLoading && kbOptions.length === 0 && docOptions.length === 0">
                    <div class="admin-topbar-suggest-item admin-layout-section-4">搜索中...</div>
                  </template>
                  <template v-if="kbOptions.length > 0">
                    <div class="admin-topbar-suggest-section">
                      <div class="admin-topbar-suggest-group">知识库</div>
                      <button
                        v-for="kb in kbOptions"
                        :key="kb.id"
                        type="button"
                        :onMousedown="
                          (event: MouseEvent) => {
                            event.preventDefault()
                            handleSearchSelect(kb)
                          }
                        "
                        class="admin-topbar-suggest-item"
                      >
                        <span class="admin-layout-label-2">{{ kb.name }}</span>
                        <span class="admin-layout-label-3">{{
                          kb.collectionName || '未设置 Collection'
                        }}</span>
                      </button>
                    </div>
                  </template>
                  <template v-if="docOptions.length > 0">
                    <div class="admin-topbar-suggest-section">
                      <div class="admin-topbar-suggest-group">文档</div>
                      <button
                        v-for="doc in docOptions"
                        :key="doc.id"
                        type="button"
                        :onMousedown="
                          (event: MouseEvent) => {
                            event.preventDefault()
                            handleDocumentSelect(doc)
                          }
                        "
                        class="admin-topbar-suggest-item"
                      >
                        <span class="admin-layout-label-2">{{ doc.docName }}</span>
                        <span class="admin-layout-label-3">{{ doc.kbName || `知识库 ${doc.kbId}` }}</span>
                      </button>
                    </div>
                  </template>
                  <template v-if="!searchLoading && kbOptions.length === 0 && docOptions.length === 0">
                    <div class="admin-topbar-suggest-item admin-layout-section-4">暂无匹配结果</div>
                  </template>
                </div>
              </template>
            </div>
          </div>
          <div class="admin-layout-row-2">
            <Button
              variant="outline"
              className="admin-layout-button-4"
              @click="openChat"
            >
              <MessageSquare class="admin-layout-chevrons-right" />
              返回聊天
            </Button>
            <a
              :href="GITHUB_REPOSITORY_URL"
              target="_blank"
              rel="noreferrer"
              class="admin-layout-a"
              aria-label="打开 GitHub 仓库"
            >
              <Github class="admin-layout-chevrons-right" />
              <span class="admin-layout-label-4">Star</span>
              <span class="admin-layout-label-5">{{
                starLabel
              }}</span>
            </a>
            <DropdownMenu>
              <DropdownMenuTrigger :asChild="true">
                <button
                  type="button"
                  class="admin-layout-button-5"
                  aria-label="用户菜单"
                >
                  <Avatar
                    :name="_store.user?.username || '管理员'"
                    :src="showAvatar ? avatarUrl : undefined"
                    className="admin-layout-avatar"
                  />
                  <span class="admin-layout-marker">{{ _store.user?.username || '管理员' }}</span>
                  <ChevronDown class="admin-layout-chevron-down-2" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" :sideOffset="8" className="admin-layout-dropdown-menu-content">
                <div class="admin-layout-section-5"
                  >{{ _store.user?.username || '管理员' }}{{ ' · ' }}{{ roleLabel }}</div
                >
                <DropdownMenuSeparator />
                <DropdownMenuItem @click="() => setPasswordOpen(true)">
                  <KeyRound class="admin-layout-key-round" />
                  修改密码
                </DropdownMenuItem>
                <DropdownMenuItem @click="handleLogout" className="admin-layout-dropdown-menu-item">
                  <LogOut class="admin-layout-key-round" />
                  退出登录
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <div :class="cn('admin-content', isGraphRoute && 'admin-content--full')">
        <template v-if="!isGraphRoute">
          <nav class="admin-breadcrumbs" aria-label="面包屑">
            <span
              v-for="(item, index) in breadcrumbs"
              :key="`${item.label}-${index}`"
              class="admin-layout-row-2"
            >
              <template v-if="item.to && !(index === breadcrumbs.length - 1)">
                <RouterLink :to="item.to">{{ item.label }}</RouterLink>
              </template>
              <template v-else>
                <span :class="index === breadcrumbs.length - 1 ? 'admin-layout-label-6' : undefined">{{
                  item.label
                }}</span>
              </template>
              <template v-if="!(index === breadcrumbs.length - 1)">
                <span>/</span>
              </template>
            </span>
          </nav>
        </template>
        <RouterView />
      </div>
    </div>
    <Dialog
      :open="passwordOpen"
      :onUpdate:open="
        (open: boolean) => {
          setPasswordOpen(open)
          if (!open) {
            setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
          }
        }
      "
    >
      <DialogContent className="admin-layout-dialog-content">
        <DialogHeader>
          <DialogTitle>修改密码</DialogTitle>
          <DialogDescription>请输入当前密码与新密码</DialogDescription>
        </DialogHeader>
        <div class="admin-layout-stack-5">
          <div class="admin-layout-stack">
            <label class="admin-layout-label-7">当前密码</label>
            <Input
              type="password"
              :value="passwordForm.currentPassword"
              :onInput="
                (event: Event) =>
                  setPasswordForm((prev) => ({
                    ...prev,
                    currentPassword: (event.target as HTMLInputElement).value
                  }))
              "
              placeholder="请输入当前密码"
              name="current-password"
              autoComplete="current-password"
            />
          </div>
          <div class="admin-layout-stack">
            <label class="admin-layout-label-7">新密码</label>
            <Input
              type="password"
              :value="passwordForm.newPassword"
              :onInput="
                (event: Event) =>
                  setPasswordForm((prev) => ({
                    ...prev,
                    newPassword: (event.target as HTMLInputElement).value
                  }))
              "
              placeholder="请输入新密码"
              name="new-password"
              autoComplete="new-password"
            />
          </div>
          <div class="admin-layout-stack">
            <label class="admin-layout-label-7">确认新密码</label>
            <Input
              type="password"
              :value="passwordForm.confirmPassword"
              :onInput="
                (event: Event) =>
                  setPasswordForm((prev) => ({
                    ...prev,
                    confirmPassword: (event.target as HTMLInputElement).value
                  }))
              "
              placeholder="再次输入新密码"
              name="confirm-new-password"
              autoComplete="new-password"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" @click="() => setPasswordOpen(false)">取消</Button>
          <Button @click="handlePasswordSubmit" :disabled="passwordSubmitting">{{
            passwordSubmitting ? '保存中...' : '保存'
          }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>

<style scoped>
:where(.admin-layout-section):is(.admin-layout-section) {
  display: flex;
  height: 100vh;
}

:where(.admin-layout-row):is(.admin-layout-row) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

:where(.admin-layout-section-2):is(.admin-layout-section-2) {
  justify-content: center;
}

:where(.admin-layout-bot):is(.admin-layout-bot) {
  height: 22px;
  width: 22px;
}

:where(.admin-layout-section-3):is(.admin-layout-section-3) {
  min-width: 0px;
}

:where(.admin-layout-nav):is(.admin-layout-nav) {
  flex: 1 1 0%;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-bottom: 1rem;
}

:where(.admin-layout-nav):is(.admin-layout-nav) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:where(.admin-layout-stack):is(.admin-layout-stack) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:where(.admin-layout-stack-2):is(.admin-layout-stack-2) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.25rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.25rem * var(--tw-space-y-reverse));
}

:where(.admin-layout-accessible-label):is(.admin-layout-accessible-label) {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border-width: 0;
}

:where(.admin-layout-button):is(.admin-layout-button) {
  width: 100%;
  color: rgb(255 255 255 / 0.6);
}

:where(.admin-layout-button-2):is(.admin-layout-button-2) {
  --tw-text-opacity: 1;
  color: rgb(255 255 255 / var(--tw-text-opacity, 1));
}

:where(.admin-layout-label):is(.admin-layout-label) {
  flex: 1 1 0%;
  text-align: left;
}

:where(.admin-layout-chevron-down):is(.admin-layout-chevron-down) {
  height: 1rem;
  width: 1rem;
  color: rgb(255 255 255 / 0.6);
}

:where(.admin-layout-stack-3):is(.admin-layout-stack-3) {
  margin-left: 1.5rem;
}

:where(.admin-layout-stack-3):is(.admin-layout-stack-3) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.25rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.25rem * var(--tw-space-y-reverse));
}

:where(.admin-layout-router-link):is(.admin-layout-router-link) {
  font-size: 13px;
}

:where(.admin-layout-chevrons-right):is(.admin-layout-chevrons-right) {
  height: 1rem;
  width: 1rem;
}

:where(.admin-layout-stack-4):is(.admin-layout-stack-4) {
  display: flex;
  min-height: 100vh;
  flex: 1 1 0%;
  flex-direction: column;
  overflow: auto;
}

:where(.admin-layout-menu):is(.admin-layout-menu) {
  height: 1.25rem;
  width: 1.25rem;
}

:where(.admin-layout-search):is(.admin-layout-search) {
  pointer-events: none;
  position: absolute;
  left: 0.75rem;
  top: 50%;
  height: 1rem;
  width: 1rem;
  --tw-translate-y: -50%;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.admin-layout-input):is(.admin-layout-input) {
  padding-left: 2.5rem;
  padding-right: 4rem;
}

:where(.admin-layout-section-4):is(.admin-layout-section-4) {
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.admin-layout-label-2):is(.admin-layout-label-2) {
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(15 23 42 / var(--tw-text-opacity, 1));
}

:where(.admin-layout-label-3):is(.admin-layout-label-3) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.admin-layout-row-2):is(.admin-layout-row-2) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.admin-layout-button-4):is(.admin-layout-button-4) {
  display: none;
  align-items: center;
  gap: 0.5rem;
}

:where(.admin-layout-a):is(.admin-layout-a) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.75rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke, opacity, box-shadow, transform, filter, backdrop-filter;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.admin-layout-a):is(.admin-layout-a):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(241 245 249 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(15 23 42 / var(--tw-text-opacity, 1));
}

:where(.admin-layout-label-4):is(.admin-layout-label-4) {
  font-weight: 500;
}

:where(.admin-layout-label-5):is(.admin-layout-label-5) {
  border-radius: 9999px;
  --tw-bg-opacity: 1;
  background-color: rgb(241 245 249 / var(--tw-bg-opacity, 1));
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:where(.admin-layout-button-5):is(.admin-layout-button-5) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 9999px;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(226 232 240 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
  padding-left: 0.625rem;
  padding-right: 0.625rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
  --tw-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  --tw-shadow-colored: 0 1px 2px 0 var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.admin-layout-avatar):is(.admin-layout-avatar) {
  height: 2rem;
  width: 2rem;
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

:where(.admin-layout-marker):is(.admin-layout-marker) {
  display: none;
}

:where(.admin-layout-chevron-down-2):is(.admin-layout-chevron-down-2) {
  height: 1rem;
  width: 1rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:global(.admin-layout-dropdown-menu-content) {
  width: 11rem;
}

:where(.admin-layout-section-5):is(.admin-layout-section-5) {
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}

:where(.admin-layout-key-round):is(.admin-layout-key-round) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.admin-layout-dropdown-menu-item):is(.admin-layout-dropdown-menu-item) {
  --tw-text-opacity: 1;
  color: rgb(225 29 72 / var(--tw-text-opacity, 1));
}

:where(.admin-layout-dropdown-menu-item):is(.admin-layout-dropdown-menu-item):focus {
  --tw-text-opacity: 1;
  color: rgb(225 29 72 / var(--tw-text-opacity, 1));
}

:where(.admin-layout-label-6):is(.admin-layout-label-6) {
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:where(.admin-layout-stack-5):is(.admin-layout-stack-5) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.75rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.75rem * var(--tw-space-y-reverse));
}

:where(.admin-layout-label-7):is(.admin-layout-label-7) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

@media (min-width: 640px) {
  :where(.admin-layout-button-4):is(.admin-layout-button-4) {
    display: inline-flex;
  }
}

@media (min-width: 640px) {
  :where(.admin-layout-marker):is(.admin-layout-marker) {
    display: inline;
  }
}

@media (min-width: 640px) {
  :global(.admin-layout-dialog-content) {
    max-width: 420px;
  }
}

@media (min-width: 1024px) {
  :where(.admin-layout-button-3):is(.admin-layout-button-3) {
    display: none;
  }
}
</style>
