<script setup lang="ts">
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { ChevronDown, Database, Search, X } from 'lucide-vue-next'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import type { KnowledgeBase } from '@/services/knowledgeService'
interface KnowledgeBaseMultiSelectProps {
  knowledgeBases: KnowledgeBase[]
  value: string[]
  onChange: (collectionNames: string[]) => void
  disabled?: boolean
  placeholder?: string
}
const componentProps = defineProps<KnowledgeBaseMultiSelectProps>()
const open = shallowRef(false),
  setOpen = refSetter(open)
const keyword = shallowRef(''),
  setKeyword = refSetter(keyword)
const searchRef = shallowRef<HTMLInputElement | null>(null)
const selected = computed(() => new Set(componentProps.value))

// 打开后聚焦搜索框，rAF 保证在 Radix 默认聚焦首个选项之后执行

// 已选知识库按选择顺序保留，缺失的 collectionName 也占位展示
// 打开后聚焦搜索框，rAF 保证在 Radix 默认聚焦首个选项之后执行

// 已选知识库按选择顺序保留，缺失的 collectionName 也占位展示
const selectedItems = computed(() =>
  componentProps.value.map((collectionName) => ({
    collectionName,
    knowledgeBase: componentProps.knowledgeBases.find(
      (item) => item.collectionName === collectionName
    )
  }))
)
const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return componentProps.knowledgeBases
  return componentProps.knowledgeBases.filter((item) =>
    `${item.name} ${item.collectionName}`.toLowerCase().includes(kw)
  )
})
const toggle = (collectionName: string, checked: boolean) => {
  if (checked) {
    componentProps.onChange([...componentProps.value, collectionName])
    return
  }
  componentProps.onChange(componentProps.value.filter((item) => item !== collectionName))
}
const selectAll = () =>
  componentProps.onChange(componentProps.knowledgeBases.map((item) => item.collectionName))
const clearAll = () => componentProps.onChange([])
watchEffectWithCleanup(
  () => {
    if (!open.value) return
    const raf = requestAnimationFrame(() => searchRef.value?.focus())
    return () => cancelAnimationFrame(raf)
  },
  () => [open.value]
)
</script>

<template>
  <DropdownMenu
    :open="open"
    @update:open="
      (next) => {
        setOpen(next)
        if (!next) setKeyword('')
      }
    "
    ><DropdownMenuTrigger :asChild="true" :disabled="componentProps.disabled"
      ><div
        role="button"
        :tabindex="componentProps.disabled ? -1 : 0"
        :aria-disabled="componentProps.disabled"
        :class="
          cn(
            'flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-2.5 py-1.5 text-sm ring-offset-background transition-colors',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            'data-[state=open]:ring-2 data-[state=open]:ring-ring data-[state=open]:ring-offset-2',
            componentProps.disabled
              ? 'cursor-not-allowed opacity-50'
              : 'cursor-pointer hover:border-slate-300'
          )
        "
      >
        <template v-if="selectedItems.length === 0"
          ><span class="text-muted-foreground">{{
            componentProps.placeholder === undefined ? '选择知识库…' : componentProps.placeholder
          }}</span></template
        ><template v-else
          ><template
            v-for="{ collectionName, knowledgeBase } in selectedItems"
            :key="collectionName"
            ><span
              class="inline-flex max-w-[16rem] items-center gap-1 rounded-md border border-indigo-100 bg-indigo-50 py-0.5 pl-2 pr-1 text-xs font-medium text-indigo-700"
            >
              <span class="truncate">{{ knowledgeBase?.name || collectionName }}</span>
              <button
                type="button"
                :tabindex="-1"
                class="flex h-4 w-4 shrink-0 items-center justify-center rounded-sm text-indigo-400 transition-colors hover:bg-indigo-100 hover:text-indigo-700"
                :aria-label="`移除 ${knowledgeBase?.name || collectionName}`"
                @pointerdown="
                  (event) => {
                    // 阻止触发器展开，仅执行移除
                    event.preventDefault()
                    event.stopPropagation()
                  }
                "
                @click="
                  (event) => {
                    event.stopPropagation()
                    toggle(collectionName, false)
                  }
                "
              >
                <X class="h-3 w-3" />
              </button> </span></template
        ></template>
        <ChevronDown class="ml-auto h-4 w-4 shrink-0 opacity-50" /></div></DropdownMenuTrigger
    ><DropdownMenuContent align="start" className="w-[var(--reka-dropdown-menu-trigger-width)] p-0"
      ><div class="flex items-center gap-2 border-b border-border px-2.5 py-2">
        <Search class="h-4 w-4 shrink-0 text-muted-foreground" />
        <input
          ref="searchRef"
          :value="keyword"
          @input="(event) => setKeyword((event.target as HTMLInputElement).value)"
          @keydown="
            (event) => {
              if (event.key === 'Escape') {
                setOpen(false)
                return
              }
              // 阻断 Radix 菜单的字母跳转，保证搜索框正常输入
              event.stopPropagation()
            }
          "
          placeholder="搜索知识库名称或 Collection…"
          class="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      <template v-if="componentProps.knowledgeBases.length > 0"
        ><div class="flex items-center justify-between px-2.5 py-1.5 text-xs text-muted-foreground">
          <span>
            已选
            <span class="font-medium text-foreground">{{ componentProps.value.length }}</span> /
            {{ componentProps.knowledgeBases.length }}
          </span>
          <div class="flex items-center gap-3">
            <button
              type="button"
              class="font-medium text-indigo-600 transition-colors hover:text-indigo-700 disabled:opacity-40"
              :disabled="componentProps.value.length === componentProps.knowledgeBases.length"
              @click="selectAll"
            >
              全选
            </button>
            <button
              type="button"
              class="font-medium text-slate-500 transition-colors hover:text-slate-700 disabled:opacity-40"
              :disabled="componentProps.value.length === 0"
              @click="clearAll"
            >
              清空
            </button>
          </div>
        </div></template
      >
      <div class="max-h-64 overflow-y-auto p-1">
        <template v-if="componentProps.knowledgeBases.length === 0"
          ><div class="flex flex-col items-center gap-1 px-2 py-8 text-center">
            <Database class="h-5 w-5 text-muted-foreground/60" />
            <span class="text-sm text-muted-foreground">暂无可用知识库</span>
          </div></template
        ><template v-else
          ><template v-if="filtered.length === 0"
            ><div class="px-2 py-8 text-center text-sm text-muted-foreground">
              未找到匹配「{{ keyword }}」的知识库
            </div></template
          ><template v-else
            ><template v-for="knowledgeBase in filtered" :key="knowledgeBase.id"
              ><DropdownMenuCheckboxItem
                :modelValue="selected.has(knowledgeBase.collectionName)"
                @update:model-value="
                  (checked: boolean | 'indeterminate') => toggle(knowledgeBase.collectionName, checked === true)
                "
                @select="(event: Event) => event.preventDefault()"
                className="items-start gap-3 py-2 pl-8 pr-2 data-[state=checked]:bg-indigo-50/60"
                ><div class="flex min-w-0 flex-1 flex-col">
                  <span class="truncate text-sm font-medium text-foreground">
                    {{ knowledgeBase.name }}
                  </span>
                  <span class="truncate font-mono text-xs text-muted-foreground">
                    {{ knowledgeBase.collectionName }}
                  </span>
                </div>
                <template v-if="typeof knowledgeBase.documentCount === 'number'"
                  ><span
                    class="shrink-0 self-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500"
                  >
                    {{ knowledgeBase.documentCount }} 文档
                  </span></template
                ></DropdownMenuCheckboxItem
              ></template
            ></template
          ></template
        >
      </div></DropdownMenuContent
    ></DropdownMenu
  >
</template>
