<script setup lang="ts">
import { refSetter } from '@/composables/component'
import { shallowRef, type VNodeChild } from 'vue'
import Header from '@/components/layout/Header.vue'
import Sidebar from '@/components/layout/Sidebar.vue'
interface MainLayoutProps {
  children?: VNodeChild
}
const sidebarOpen = shallowRef(false),
  setSidebarOpen = refSetter(sidebarOpen)
</script>

<template>
  <div class="flex min-h-screen bg-[#FAFAFA]">
    <Sidebar :isOpen="sidebarOpen" @close="() => setSidebarOpen(false)" />
    <div class="flex min-h-screen flex-1 flex-col bg-white">
      <Header @toggle-sidebar="() => setSidebarOpen((prev) => !prev)" />
      <main class="flex-1 min-h-0 overflow-hidden bg-white">
        <slot />
      </main>
    </div>
  </div>
</template>
