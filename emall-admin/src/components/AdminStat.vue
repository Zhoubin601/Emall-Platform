<script setup lang="ts">
import type { LucideIcon } from 'lucide-vue-next'

defineProps<{
  icon: LucideIcon
  label: string
  value: string | number
  hint?: string
  active?: boolean
  tone?: 'good' | 'warning' | 'danger'
  onClick?: () => void
}>()
</script>

<template>
  <component :is="onClick ? 'button' : 'div'" class="stat" :class="tone"
    :aria-pressed="onClick ? active : undefined" @click="onClick">
    <span class="stat-icon"><component :is="icon" :size="18" aria-hidden="true" /></span>
    <span class="label">{{ label }}</span>
    <strong>{{ value.toLocaleString('zh-CN') }}</strong>
    <small v-if="hint">{{ hint }}</small>
  </component>
</template>

<style scoped>
.stat {
  display: grid;
  align-items: center;
  grid-template-columns: auto 1fr auto;
  grid-template-rows: auto 1fr;
  gap: 2px 12px;
  padding: 16px;
  text-align: left;
  background: #fff;
  border: 1px solid #e6e9ef;
  box-shadow: 0 1px 2px #10182808;
  border-radius: 14px;
  transition: border-color .15s, background-color .15s;
}
button.stat:hover { border-color: #a5b4fc; }
.stat[aria-pressed=true] { border-color: #818cf8; background: #f9faff; box-shadow: inset 0 0 0 1px #c7d2fe; }
.stat-icon {
  display: grid;
  grid-row: 1 / 3;
  place-items: center;
  align-self: start;
  width: 36px;
  height: 36px;
  color: #4f6ef7;
  background: #eef2ff;
  border-radius: 11px;
}
.good .stat-icon { color: #059669; background: #ecfdf3; }
.warning .stat-icon { color: #c2410c; background: #fff7ed; }
.danger .stat-icon { color: #dc2626; background: #fef2f2; }
.label { grid-column: 2 / -1; font-size: 13px; color: #475467; }
strong { grid-column: 2; font-size: 24px; font-weight: 600; font-variant-numeric: tabular-nums; }
small { color: var(--muted); font-size: 12px; }
@container workspace (max-width: 920px) {
  .stat { padding: 12px; }
}
@container workspace (max-width: 560px) {
  .stat { grid-template-columns: 1fr auto; padding: 10px; gap: 2px; }
  .stat-icon { grid-column: 2; grid-row: 1; width: 24px; height: 24px; border-radius: 7px; }
  .stat-icon svg { width: 14px; }
  .label { grid-column: 1; grid-row: 1; font-size: 12px; }
  strong { grid-column: 1 / -1; font-size: 20px; }
  small { grid-column: 1 / -1; font-size: 11px; }
}
</style>
