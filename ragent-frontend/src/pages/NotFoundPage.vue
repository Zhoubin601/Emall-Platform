<script setup lang="ts">
import { Link } from '@/router/navigation'
import { Button } from '@/components/ui/button'
</script>

<template>
  <div class="flex min-h-screen items-center justify-center px-4">
    <div class="chat-surface max-w-md rounded-3xl p-8 text-center">
      <p class="font-display text-2xl font-semibold">页面不存在</p>
      <p class="mt-2 text-sm text-muted-foreground">你访问的页面不存在。</p>
      <Button :asChild="true" className="mt-6"><Link to="/chat">返回聊天</Link></Button>
    </div>
  </div>
</template>
