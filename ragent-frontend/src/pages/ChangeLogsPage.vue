<script setup lang="ts">
import { Link } from '@/router/navigation'
import { ArrowLeft, MessageSquare } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { BizChangeLogPage } from '@/pages/admin/change-logs/BizChangeLogPage'
</script>

<template>
  <div class="admin-layout min-h-screen bg-slate-50">
    <div class="admin-main min-h-screen">
      <header class="admin-topbar">
        <div class="admin-topbar-inner">
          <div class="flex items-center gap-3">
            <Link to="/chat"
              ><Button variant="outline" size="sm"
                ><ArrowLeft class="mr-2 h-4 w-4" />返回聊天</Button
              ></Link
            >
            <div>
              <div class="text-sm font-semibold text-slate-900">Ragent AI</div>
              <div class="text-xs text-slate-500">业务变更审计</div>
            </div>
          </div>
          <Link to="/chat"
            ><Button variant="ghost" size="sm"
              ><MessageSquare class="mr-2 h-4 w-4" />对话</Button
            ></Link
          >
        </div>
      </header>
      <main class="admin-content">
        <BizChangeLogPage />
      </main>
    </div>
  </div>
</template>
