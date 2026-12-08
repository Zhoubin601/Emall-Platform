<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { ArrowLeft, MessageSquare } from 'lucide-vue-next'
import { Button } from '@/components/ui/button.vue'
import BizChangeLogPage from '@/pages/admin/change-logs/BizChangeLogPage.vue'
</script>

<template>
  <div class="admin-layout change-logs-section">
    <div class="admin-main change-logs-section-2">
      <header class="admin-topbar">
        <div class="admin-topbar-inner">
          <div class="change-logs-row">
            <RouterLink to="/chat"
              ><Button variant="outline" size="sm"
                ><ArrowLeft class="change-logs-arrow-left" />返回聊天</Button
              ></RouterLink
            >
            <div>
              <div class="change-logs-section-3">Ragent AI</div>
              <div class="change-logs-section-4">业务变更审计</div>
            </div>
          </div>
          <RouterLink to="/chat"
            ><Button variant="ghost" size="sm"
              ><MessageSquare class="change-logs-arrow-left" />对话</Button
            ></RouterLink
          >
        </div>
      </header>
      <main class="admin-content">
        <BizChangeLogPage />
      </main>
    </div>
  </div>
</template>

<style scoped>
:where(.change-logs-section):is(.change-logs-section) {
  min-height: 100vh;
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
}

:where(.change-logs-section-2):is(.change-logs-section-2) {
  min-height: 100vh;
}

:where(.change-logs-row):is(.change-logs-row) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

:where(.change-logs-arrow-left):is(.change-logs-arrow-left) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.change-logs-section-3):is(.change-logs-section-3) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(15 23 42 / var(--tw-text-opacity, 1));
}

:where(.change-logs-section-4):is(.change-logs-section-4) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}
</style>
