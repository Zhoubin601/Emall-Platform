<script setup lang="ts">
import { RefreshCw, Search } from 'lucide-vue-next'
import { Button } from '@/components/ui/button.vue'
import { Input } from '@/components/ui/input.vue'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select.vue'
import {
  STATUS_OPTIONS,
  type TraceFilters,
  type TraceStatus
} from '@/pages/admin/traces/traceUtils'
interface FilterBarProps {
  filters: TraceFilters
  onFiltersChange: (next: Partial<TraceFilters>) => void
  onSearch: () => void
  onRefresh: () => void
  onReset: () => void
}
const componentProps = defineProps<FilterBarProps>()
</script>

<template>
  <div class="trace-list-filter-card">
    <div class="trace-list-filter-body">
      <div class="trace-list-filter-grid">
        <Input
          className="trace-list-control"
          :value="componentProps.filters.traceId"
          @input="
            (event) =>
              componentProps.onFiltersChange({
                traceId: (event.target as HTMLInputElement).value
              })
          "
          placeholder="按 Trace Id 过滤"
        />
        <Input
          className="trace-list-control"
          :value="componentProps.filters.conversationId"
          @input="
            (event) =>
              componentProps.onFiltersChange({
                conversationId: (event.target as HTMLInputElement).value
              })
          "
          placeholder="按会话 ID 过滤"
        />
        <Input
          className="trace-list-control"
          :value="componentProps.filters.taskId"
          @input="
            (event) =>
              componentProps.onFiltersChange({
                taskId: (event.target as HTMLInputElement).value
              })
          "
          placeholder="按 Task ID 过滤"
        />
        <Select
          :modelValue="componentProps.filters.status || '__all__'"
          @update:model-value="
            (value) => {
              const nextStatus = value === '__all__' ? '' : (value as TraceStatus)
              componentProps.onFiltersChange({
                status: nextStatus
              })
            }
          "
          ><SelectTrigger className="trace-list-control"
            ><SelectValue placeholder="全部状态" /></SelectTrigger
          ><SelectContent
            ><template v-for="option in STATUS_OPTIONS" :key="option.value || '__all__'"
              ><SelectItem :value="option.value || '__all__'">{{
                option.label
              }}</SelectItem></template
            ></SelectContent
          ></Select
        >
        <div class="trace-list-filter-actions">
          <div class="trace-list-action-group">
            <Button
              className="trace-list-btn trace-list-btn-reset"
              variant="ghost"
              @click="componentProps.onReset"
              >重置</Button
            >
            <Button
              className="trace-list-btn trace-list-btn-refresh"
              variant="outline"
              @click="componentProps.onRefresh"
              ><RefreshCw class="filter-bar-refresh-cw" />刷新</Button
            >
            <Button
              className="trace-list-btn trace-list-btn-primary"
              @click="componentProps.onSearch"
              ><Search class="filter-bar-refresh-cw" />查询</Button
            >
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
:where(.filter-bar-refresh-cw):is(.filter-bar-refresh-cw) {
  height: 1rem;
  width: 1rem;
}
</style>
