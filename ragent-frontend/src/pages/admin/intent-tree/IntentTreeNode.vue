<script setup lang="ts">
import { computed } from 'vue'
import { ChevronDown, ChevronRight } from 'lucide-vue-next'
import { Badge } from '@/components/ui/badge.vue'
import { cn } from '@/lib/utils'
import type { IntentNodeTree as IntentNode } from '@/services/intentTreeService'
import { resolveKindBadge, resolveKindLabel, resolveLevelLabel } from './intentLabels'

const props = defineProps<{
  node: IntentNode
  depth: number
  selectedCode: string | null
  expanded: Record<string, boolean>
}>()

const emit = defineEmits<{
  select: [code: string]
  toggle: [code: string, expanded: boolean]
}>()

const isExpanded = computed(() => props.expanded[props.node.intentCode] ?? true)
</script>

<template>
  <div>
    <div
      :class="cn(
        'group intent-tree-node-section',
        selectedCode === node.intentCode ? 'intent-tree-node-section-2' : 'intent-tree-node-section-3'
      )"
      :style="{ paddingLeft: (depth * 16 + 12) + 'px' }"
      @click="emit('select', node.intentCode)"
    >
      <div class="intent-tree-node-row">
        <button
          v-if="node.children?.length"
          type="button"
          class="intent-tree-node-button"
          :aria-label="isExpanded ? '收起节点' : '展开节点'"
          @click.stop="emit('toggle', node.intentCode, !isExpanded)"
        >
          <ChevronDown v-if="isExpanded" class="intent-tree-node-chevron-down" />
          <ChevronRight v-else class="intent-tree-node-chevron-down" />
        </button>
        <span v-else class="intent-tree-node-marker" />
        <div class="intent-tree-node-row">
          <span class="intent-tree-node-label">{{ node.name }}</span>
          <Badge variant="outline">{{ resolveLevelLabel(node.level) }}</Badge>
          <Badge :variant="resolveKindBadge(node.kind)">{{ resolveKindLabel(node.kind) }}</Badge>
        </div>
      </div>
      <div class="intent-tree-node-row-2">
        <span class="intent-tree-node-marker-2">{{ node.intentCode }}</span>
      </div>
    </div>
    <template v-if="isExpanded">
      <IntentTreeNode
        v-for="child in node.children"
        :key="child.intentCode"
        :node="child"
        :depth="depth + 1"
        :selected-code="selectedCode"
        :expanded="expanded"
        @select="emit('select', $event)"
        @toggle="(code, value) => emit('toggle', code, value)"
      />
    </template>
  </div>
</template>

<style scoped>
:where(.intent-tree-node-section):is(.intent-tree-node-section) {
  display: flex;
  cursor: pointer;
  align-items: center;
  justify-content: space-between;
  border-radius: 0.75rem;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.intent-tree-node-section-2):is(.intent-tree-node-section-2) {
  --tw-bg-opacity: 1;
  background-color: rgb(241 245 249 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(15 23 42 / var(--tw-text-opacity, 1));
}

:where(.intent-tree-node-section-3):is(.intent-tree-node-section-3):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(248 250 252 / var(--tw-bg-opacity, 1));
}

:where(.intent-tree-node-row):is(.intent-tree-node-row) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.intent-tree-node-button):is(.intent-tree-node-button) {
  display: flex;
  height: 1.25rem;
  width: 1.25rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.375rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.intent-tree-node-button):is(.intent-tree-node-button):hover {
  color: hsl(var(--foreground));
}

:where(.intent-tree-node-chevron-down):is(.intent-tree-node-chevron-down) {
  height: 1rem;
  width: 1rem;
}

:where(.intent-tree-node-marker):is(.intent-tree-node-marker) {
  height: 1.25rem;
  width: 1.25rem;
}

:where(.intent-tree-node-label):is(.intent-tree-node-label) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  color: hsl(var(--foreground));
}

:where(.intent-tree-node-row-2):is(.intent-tree-node-row-2) {
  display: none;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

.group:hover :where(.intent-tree-node-row-2):is(.intent-tree-node-row-2) {
  display: flex;
}

:where(.intent-tree-node-marker-2):is(.intent-tree-node-marker-2) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
