<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ChevronDown, ChevronRight, ChevronsLeft, ChevronsRight, LogOut, Menu,
  Search, Store, UserRound, X,
} from 'lucide-vue-next'
import { useAdminStore } from '../stores/admin'
import { navigation, type NavItem } from './navigation'

const route = useRoute()
const router = useRouter()
const store = useAdminStore()
const dashboard = computed(() => route.path === '/dashboard')
const superAdmin = computed(() => store.adminInfo.role === 2)
const adminName = computed<string>(() => store.adminInfo.nickname || store.adminInfo.username || '管理员')
const avatar = computed(() => store.adminInfo.avatar?.includes('default-avatar') ? '' : store.adminInfo.avatar)
const mallUrl = new URL(window.location.origin)
mallUrl.port = '5173'
const mallOrigin = import.meta.env.VITE_MALL_ORIGIN?.trim() || mallUrl.origin

const groups = computed(() => navigation.map(group => ({
  ...group,
  items: group.items.filter(item => !item.superOnly || superAdmin.value),
})))
const compact = window.matchMedia('(max-width: 960px)')
const mobile = ref(compact.matches)
const collapsed = ref(false)
const drawer = ref<HTMLDialogElement>()
const content = ref<HTMLElement>()
const search = ref<HTMLInputElement>()
const query = ref('')
const searching = ref(false)
const selected = ref(0)
const results = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  return groups.value.flatMap(group => group.items)
    .filter(item => [item.label, item.keywords, item.path].some(text => text?.includes(keyword)))
})
const showResults = computed(() => searching.value && !!query.value.trim())

function resetSearch() {
  searching.value = false
  query.value = ''
  search.value?.blur()
}

function navigate(item?: NavItem) {
  if (!item) return
  resetSearch()
  router.push(item.path)
}

function changeSelection(step: number) {
  const count = results.value.length
  if (!showResults.value || !count) return
  selected.value = (selected.value + step + count) % count
  document.getElementById('nav-result-' + selected.value)?.scrollIntoView({ block: 'nearest' })
}

function focusSearch(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' &&
      !document.querySelector('dialog[open], .el-overlay:not([style*="display: none"])')) {
    event.preventDefault()
    search.value?.focus()
    search.value?.select()
  }
}

function handleViewport() {
  if (mobile.value) drawer.value?.close()
  mobile.value = compact.matches
}

function logout() {
  store.clearToken()
  router.replace('/login')
}

watch(query, () => { selected.value = 0 })
watch(() => route.path, () => {
  resetSearch()
  if (mobile.value) drawer.value?.close()
  content.value?.scrollTo(0, 0)
})
onMounted(() => {
  compact.addEventListener('change', handleViewport)
  window.addEventListener('keydown', focusSearch)
})
onUnmounted(() => {
  compact.removeEventListener('change', handleViewport)
  window.removeEventListener('keydown', focusSearch)
})
</script>

<template>
  <div class="admin-layout" :class="{ collapsed: collapsed && !mobile }">
    <component :is="mobile ? 'dialog' : 'aside'" ref="drawer" class="sidebar" aria-label="管理菜单"
      @click.self="mobile && drawer?.close()">
      <div class="sidebar-inner">
        <div class="brand-row">
          <RouterLink to="/dashboard" class="brand" aria-label="E-MALL 管理后台" @click="mobile && drawer?.close()">
            <img src="/favicon.svg" alt="" width="40" height="40" />
            <span>E-MALL 管理后台<small>Commerce Console</small></span>
          </RouterLink>
          <button v-if="mobile" class="icon-button" aria-label="关闭导航" @click="drawer?.close()"><X :size="18" /></button>
        </div>
        <nav aria-label="后台导航">
          <section v-for="group in groups" :key="group.title">
            <p>{{ group.title }}</p>
            <RouterLink v-for="item in group.items" :key="item.path" :to="item.path"
              :aria-label="item.label" :title="collapsed && !mobile ? item.label : undefined"
              @click="mobile && drawer?.close()">
              <component :is="item.icon" :size="16" aria-hidden="true" />
              <span>{{ item.label }}</span>
            </RouterLink>
          </section>
        </nav>
        <button v-if="!mobile" class="collapse" :aria-label="collapsed ? '展开侧边栏' : '收起侧边栏'"
          :aria-expanded="!collapsed" @click="collapsed = !collapsed">
          <component :is="collapsed ? ChevronsRight : ChevronsLeft" :size="16" />
          <span>收起侧边栏</span>
        </button>
      </div>
    </component>
    <div ref="content" class="workspace" :class="{ overview: dashboard }">
      <header class="topbar">
        <div class="topbar-inner">
          <button v-if="mobile" class="icon-button" aria-label="打开导航" @click="drawer?.showModal()"><Menu :size="20" /></button>
          <div class="nav-search">
            <Search :size="16" aria-hidden="true" />
            <input ref="search" v-model="query" placeholder="搜索管理页面..." aria-label="搜索管理页面"
              role="combobox" aria-controls="nav-results" :aria-expanded="showResults" autocomplete="off"
              :aria-activedescendant="showResults && results.length ? 'nav-result-' + selected : undefined"
              @focus="searching = true" @blur="searching = false"
              @keydown.down.prevent="changeSelection(1)" @keydown.up.prevent="changeSelection(-1)"
              @keydown.enter.prevent="!$event.isComposing && showResults && navigate(results[selected])"
              @keydown.esc="resetSearch" />
            <kbd v-if="!query">Ctrl K</kbd>
            <div v-show="showResults" id="nav-results" role="listbox">
              <div v-for="(item, index) in results" :id="'nav-result-' + index" :key="item.path"
                role="option" :aria-selected="selected === index" @mousemove="selected = index"
                @mousedown.prevent @click="navigate(item)">
                <component :is="item.icon" :size="16" />{{ item.label }}
              </div>
              <p v-if="!results.length">未找到相关页面</p>
            </div>
          </div>
          <a class="mall-link" :href="mallOrigin" target="_blank" rel="noopener" aria-label="返回商城">
            <Store :size="16" /><span>返回商城</span>
          </a>
          <el-dropdown trigger="click" placement="bottom-end">
            <button class="account" :aria-label="adminName + '，账户菜单'">
              <el-avatar :size="32" :src="avatar">{{ adminName.charAt(0).toUpperCase() }}</el-avatar>
              <span class="name">{{ adminName }}</span><ChevronDown :size="16" />
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item disabled>{{ superAdmin ? '超级管理员' : '普通管理员' }}</el-dropdown-item>
                <el-dropdown-item :icon="UserRound" @click="router.push('/profile')">个人中心</el-dropdown-item>
                <el-dropdown-item divided :icon="LogOut" @click="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>
      <main class="admin-content">
        <template v-if="!dashboard">
          <div class="breadcrumbs">
            <RouterLink to="/dashboard">首页</RouterLink><ChevronRight :size="13" />{{ route.meta.title }}
          </div>
          <h1>{{ route.meta.title }}</h1>
        </template>
        <RouterView />
      </main>
    </div>
  </div>
</template>

<style scoped src="./layout.css"></style>
