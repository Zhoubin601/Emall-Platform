<script setup lang="ts">
import { onErrorCaptured, shallowRef } from 'vue'
import { Toaster } from 'vue-sonner'
import { Button } from '@/components/ui/button'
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
  <div v-if="failure" class="flex min-h-screen items-center justify-center px-6">
    <div class="chat-surface max-w-md rounded-3xl p-8 text-center">
      <p class="font-display text-xl font-semibold">出现了一点问题</p>
      <p class="mt-3 text-sm text-muted-foreground">{{ failure.message }}</p>
      <Button class-name="mt-6" @click="reload">刷新</Button>
    </div>
  </div>
  <RouterView v-else />
  <Toaster rich-colors position="top-right" close-button :duration="2500" />
</template>
