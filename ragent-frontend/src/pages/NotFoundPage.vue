<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { Button } from '@/components/ui/button.vue'
</script>

<template>
  <div class="not-found-section">
    <div class="chat-surface not-found-section-2">
      <p class="not-found-text">页面不存在</p>
      <p class="not-found-text-2">你访问的页面不存在。</p>
      <Button :asChild="true" className="not-found-button"><RouterLink to="/chat">返回聊天</RouterLink></Button>
    </div>
  </div>
</template>

<style scoped>
:where(.not-found-section):is(.not-found-section) {
  display: flex;
  min-height: 100vh;
  align-items: center;
  justify-content: center;
  padding-left: 1rem;
  padding-right: 1rem;
}

:where(.not-found-section-2):is(.not-found-section-2) {
  max-width: 28rem;
  border-radius: 1.5rem;
  padding: 2rem;
  text-align: center;
}

:where(.not-found-text):is(.not-found-text) {
  font-family: 'Space Grotesk', ui-sans-serif, system-ui;
  font-size: 1.5rem;
  line-height: 2rem;
  font-weight: 600;
}

:where(.not-found-text-2):is(.not-found-text-2) {
  margin-top: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.not-found-button):is(.not-found-button) {
  margin-top: 1.5rem;
}
</style>
