<script setup lang="ts">
import { computed } from 'vue'
import { Loader2 } from 'lucide-vue-next'
import { normalizeStatus, statusLabel } from '@/pages/admin/traces/traceUtils'
import { cn } from '@/lib/utils'
interface TraceStatusChipProps {
  status?: string | null
  className?: string
}

/** 链路状态胶囊：语义色区分成功/失败/已取消/运行中，列表页与详情页共用 */
const componentProps = defineProps<TraceStatusChipProps>()
const normalized = computed(() => normalizeStatus(componentProps.status) || 'unknown')
const isRunning = computed(() => normalized.value === 'running')
</script>

<template>
  <span :class="cn('trace-status-chip', componentProps.className)" :data-status="normalized">
    <template v-if="isRunning"><Loader2 class="trace-status-chip-icon trace-status-chip-loader2" /></template
    ><template v-else><span class="trace-status-chip-dot" /></template>
    <span>{{ statusLabel(componentProps.status) }}</span>
  </span>
</template>

<style scoped>
:where(.trace-status-chip-loader2):is(.trace-status-chip-loader2) {
  animation: spin 1s linear infinite;
}

@keyframes spin {
    to {
        transform: rotate(360deg)
    }
}
</style>
