<script setup lang="ts">
import { onErrorCaptured, shallowRef } from 'vue'
import { Toaster } from 'vue-sonner'
import { Button } from '@/components/ui/button.vue'
import 'vue-sonner/style.css'

const failure = shallowRef<Error>()

onErrorCaptured((error) => {
  console.error('App error', error)
  failure.value = error as Error
  return false
})

function reload() {
  window.location.reload()
}
</script>

<template>
  <div v-if="failure" class="app-section">
    <div class="chat-surface app-section-2">
      <p class="app-text">出现了一点问题</p>
      <p class="app-text-2">{{ failure.message }}</p>
      <Button class-name="app-button" @click="reload">刷新</Button>
    </div>
  </div>
  <RouterView v-else />
  <Toaster rich-colors position="top-right" close-button :duration="2500" />
</template>

<style scoped>
:where(.app-section):is(.app-section) {
  display: flex;
  min-height: 100vh;
  align-items: center;
  justify-content: center;
  padding-left: 1.5rem;
  padding-right: 1.5rem;
}

:where(.app-section-2):is(.app-section-2) {
  max-width: 28rem;
  border-radius: 1.5rem;
  padding: 2rem;
  text-align: center;
}

:where(.app-text):is(.app-text) {
  font-family: 'Space Grotesk', ui-sans-serif, system-ui;
  font-size: 1.25rem;
  line-height: 1.75rem;
  font-weight: 600;
}

:where(.app-text-2):is(.app-text-2) {
  margin-top: 0.75rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.app-button):is(.app-button) {
  margin-top: 1.5rem;
}
</style>
