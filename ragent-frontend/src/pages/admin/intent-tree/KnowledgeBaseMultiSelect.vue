<script setup lang="ts">
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { computed, shallowRef } from 'vue'
import { ChevronDown, Database, Search, X } from 'lucide-vue-next'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu.vue'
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
            'knowledge-base-multi-select-row',
            'knowledge-base-multi-select-section',
            'knowledge-base-multi-select-section-2',
            componentProps.disabled
              ? 'knowledge-base-multi-select-section-3'
              : 'knowledge-base-multi-select-section-4'
          )
        "
      >
        <template v-if="selectedItems.length === 0"
          ><span class="knowledge-base-multi-select-label">{{
            componentProps.placeholder === undefined ? '选择知识库…' : componentProps.placeholder
          }}</span></template
        ><template v-else
          ><template
            v-for="{ collectionName, knowledgeBase } in selectedItems"
            :key="collectionName"
            ><span
              class="knowledge-base-multi-select-label-2"
            >
              <span class="knowledge-base-multi-select-marker">{{ knowledgeBase?.name || collectionName }}</span>
              <button
                type="button"
                :tabindex="-1"
                class="knowledge-base-multi-select-button"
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
                <X class="knowledge-base-multi-select-x" />
              </button> </span></template
        ></template>
        <ChevronDown class="knowledge-base-multi-select-chevron-down" /></div></DropdownMenuTrigger
    ><DropdownMenuContent align="start" className="knowledge-base-multi-select-dropdown-menu-content"
      ><div class="knowledge-base-multi-select-row-2">
        <Search class="knowledge-base-multi-select-search" />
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
          class="knowledge-base-multi-select-input"
        />
      </div>
      <template v-if="componentProps.knowledgeBases.length > 0"
        ><div class="knowledge-base-multi-select-section-5">
          <span>
            已选
            <span class="knowledge-base-multi-select-label-3">{{ componentProps.value.length }}</span> /
            {{ componentProps.knowledgeBases.length }}
          </span>
          <div class="knowledge-base-multi-select-row-3">
            <button
              type="button"
              class="knowledge-base-multi-select-button-2"
              :disabled="componentProps.value.length === componentProps.knowledgeBases.length"
              @click="selectAll"
            >
              全选
            </button>
            <button
              type="button"
              class="knowledge-base-multi-select-button-3"
              :disabled="componentProps.value.length === 0"
              @click="clearAll"
            >
              清空
            </button>
          </div>
        </div></template
      >
      <div class="knowledge-base-multi-select-content">
        <template v-if="componentProps.knowledgeBases.length === 0"
          ><div class="knowledge-base-multi-select-stack">
            <Database class="knowledge-base-multi-select-database" />
            <span class="knowledge-base-multi-select-label-4">暂无可用知识库</span>
          </div></template
        ><template v-else
          ><template v-if="filtered.length === 0"
            ><div class="knowledge-base-multi-select-section-6">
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
                className="knowledge-base-multi-select-dropdown-menu-checkbox-item"
                ><div class="knowledge-base-multi-select-stack-2">
                  <span class="knowledge-base-multi-select-label-5">
                    {{ knowledgeBase.name }}
                  </span>
                  <span class="knowledge-base-multi-select-label-6">
                    {{ knowledgeBase.collectionName }}
                  </span>
                </div>
                <template v-if="typeof knowledgeBase.documentCount === 'number'"
                  ><span
                    class="knowledge-base-multi-select-label-7"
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

<style scoped>
:where(.knowledge-base-multi-select-row):is(.knowledge-base-multi-select-row) {
  display: flex;
  min-height: 2.5rem;
  width: 100%;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
  border-radius: 0.375rem;
  border-width: 1px;
  border-color: hsl(var(--input));
  background-color: hsl(var(--background));
  padding-left: 0.625rem;
  padding-right: 0.625rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-ring-offset-color: hsl(var(--background));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.knowledge-base-multi-select-section):is(.knowledge-base-multi-select-section):focus {
  outline: 2px solid transparent;
  outline-offset: 2px;
}

:where(.knowledge-base-multi-select-section):is(.knowledge-base-multi-select-section):focus-visible {
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-color: hsl(var(--ring));
  --tw-ring-offset-width: 2px;
}

:where(.knowledge-base-multi-select-section-2):is(.knowledge-base-multi-select-section-2)[data-state="open"] {
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-color: hsl(var(--ring));
  --tw-ring-offset-width: 2px;
}

:where(.knowledge-base-multi-select-section-3):is(.knowledge-base-multi-select-section-3) {
  cursor: not-allowed;
  opacity: 0.5;
}

:where(.knowledge-base-multi-select-section-4):is(.knowledge-base-multi-select-section-4) {
  cursor: pointer;
}

:where(.knowledge-base-multi-select-section-4):is(.knowledge-base-multi-select-section-4):hover {
  --tw-border-opacity: 1;
  border-color: rgb(203 213 225 / var(--tw-border-opacity, 1));
}

:where(.knowledge-base-multi-select-label):is(.knowledge-base-multi-select-label) {
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-base-multi-select-label-2):is(.knowledge-base-multi-select-label-2) {
  display: inline-flex;
  max-width: 16rem;
  align-items: center;
  gap: 0.25rem;
  border-radius: 0.375rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(224 231 255 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(238 242 255 / var(--tw-bg-opacity, 1));
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  padding-left: 0.5rem;
  padding-right: 0.25rem;
  font-size: 0.75rem;
  line-height: 1rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(67 56 202 / var(--tw-text-opacity, 1));
}

:where(.knowledge-base-multi-select-marker):is(.knowledge-base-multi-select-marker) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:where(.knowledge-base-multi-select-button):is(.knowledge-base-multi-select-button) {
  display: flex;
  height: 1rem;
  width: 1rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 0.125rem;
  --tw-text-opacity: 1;
  color: rgb(129 140 248 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.knowledge-base-multi-select-button):is(.knowledge-base-multi-select-button):hover {
  --tw-bg-opacity: 1;
  background-color: rgb(224 231 255 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(67 56 202 / var(--tw-text-opacity, 1));
}

:where(.knowledge-base-multi-select-x):is(.knowledge-base-multi-select-x) {
  height: 0.75rem;
  width: 0.75rem;
}

:where(.knowledge-base-multi-select-chevron-down):is(.knowledge-base-multi-select-chevron-down) {
  margin-left: auto;
  height: 1rem;
  width: 1rem;
  flex-shrink: 0;
  opacity: 0.5;
}

:global(.knowledge-base-multi-select-dropdown-menu-content) {
  width: var(--reka-dropdown-menu-trigger-width);
  padding: 0px;
}

:where(.knowledge-base-multi-select-row-2):is(.knowledge-base-multi-select-row-2) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-bottom-width: 1px;
  border-color: hsl(var(--border));
  padding-left: 0.625rem;
  padding-right: 0.625rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
}

:where(.knowledge-base-multi-select-search):is(.knowledge-base-multi-select-search) {
  height: 1rem;
  width: 1rem;
  flex-shrink: 0;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-base-multi-select-input):is(.knowledge-base-multi-select-input) {
  width: 100%;
  background-color: transparent;
  font-size: 0.875rem;
  line-height: 1.25rem;
  outline: 2px solid transparent;
  outline-offset: 2px;
}

:where(.knowledge-base-multi-select-input):is(.knowledge-base-multi-select-input)::placeholder {
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-base-multi-select-section-5):is(.knowledge-base-multi-select-section-5) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-left: 0.625rem;
  padding-right: 0.625rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-base-multi-select-label-3):is(.knowledge-base-multi-select-label-3) {
  font-weight: 500;
  color: hsl(var(--foreground));
}

:where(.knowledge-base-multi-select-row-3):is(.knowledge-base-multi-select-row-3) {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

:where(.knowledge-base-multi-select-button-2):is(.knowledge-base-multi-select-button-2) {
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(79 70 229 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.knowledge-base-multi-select-button-2):is(.knowledge-base-multi-select-button-2):hover {
  --tw-text-opacity: 1;
  color: rgb(67 56 202 / var(--tw-text-opacity, 1));
}

:where(.knowledge-base-multi-select-button-2):is(.knowledge-base-multi-select-button-2):disabled {
  opacity: 0.4;
}

:where(.knowledge-base-multi-select-button-3):is(.knowledge-base-multi-select-button-3) {
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.knowledge-base-multi-select-button-3):is(.knowledge-base-multi-select-button-3):hover {
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:where(.knowledge-base-multi-select-button-3):is(.knowledge-base-multi-select-button-3):disabled {
  opacity: 0.4;
}

:where(.knowledge-base-multi-select-content):is(.knowledge-base-multi-select-content) {
  max-height: 16rem;
  overflow-y: auto;
  padding: 0.25rem;
}

:where(.knowledge-base-multi-select-stack):is(.knowledge-base-multi-select-stack) {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 2rem;
  padding-bottom: 2rem;
  text-align: center;
}

:where(.knowledge-base-multi-select-database):is(.knowledge-base-multi-select-database) {
  height: 1.25rem;
  width: 1.25rem;
  color: hsl(var(--muted-foreground) / 0.6);
}

:where(.knowledge-base-multi-select-label-4):is(.knowledge-base-multi-select-label-4) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-base-multi-select-section-6):is(.knowledge-base-multi-select-section-6) {
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 2rem;
  padding-bottom: 2rem;
  text-align: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-base-multi-select-dropdown-menu-checkbox-item):is(.knowledge-base-multi-select-dropdown-menu-checkbox-item) {
  align-items: flex-start;
  gap: 0.75rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  padding-left: 2rem;
  padding-right: 0.5rem;
}

:where(.knowledge-base-multi-select-dropdown-menu-checkbox-item):is(.knowledge-base-multi-select-dropdown-menu-checkbox-item)[data-state="checked"] {
  background-color: rgb(238 242 255 / 0.6);
}

:where(.knowledge-base-multi-select-stack-2):is(.knowledge-base-multi-select-stack-2) {
  display: flex;
  min-width: 0px;
  flex: 1 1 0%;
  flex-direction: column;
}

:where(.knowledge-base-multi-select-label-5):is(.knowledge-base-multi-select-label-5) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  color: hsl(var(--foreground));
}

:where(.knowledge-base-multi-select-label-6):is(.knowledge-base-multi-select-label-6) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 0.75rem;
  line-height: 1rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.knowledge-base-multi-select-label-7):is(.knowledge-base-multi-select-label-7) {
  flex-shrink: 0;
  align-self: center;
  border-radius: 9999px;
  --tw-bg-opacity: 1;
  background-color: rgb(241 245 249 / var(--tw-bg-opacity, 1));
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-size: 11px;
  --tw-text-opacity: 1;
  color: rgb(100 116 139 / var(--tw-text-opacity, 1));
}
</style>
