<script setup lang="ts">
defineOptions({
  name: 'AgentPromptPage',
  inheritAttrs: false
})
import { computed, shallowRef } from 'vue'
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Copy, Info, Lock, RotateCcw, Save } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button.vue'
import { Badge } from '@/components/ui/badge.vue'
import { Textarea } from '@/components/ui/textarea.vue'
import type { OrchestrationMode, AgentPromptSlot, SlotGroup } from '@/services/agentProfileService'
import { getAgentPrompts, getDefaultPrompt, saveAgentPrompt } from '@/services/agentProfileService'
import { getErrorMessage } from '@/utils/error'
import { AgentModeLabel } from './AgentModeLabel.vue'
import { cn } from '@/lib/utils'
const GROUP_ORDER: SlotGroup[] = ['WORKFLOW', 'AGENT', 'COMMON']
const GROUP_HINT: Record<SlotGroup, string> = {
  WORKFLOW: '仅 WorkFlow 架构下生效',
  AGENT: '仅 Agent 架构下生效',
  COMMON: '两种架构下都生效'
}
const route = useRoute()
const agentId = computed(() => route.params.agentId as string | undefined)
const router = useRouter()
const agentName = shallowRef(''),
  setAgentName = refSetter(agentName)
const defaultName = shallowRef('默认助手'),
  setDefaultName = refSetter(defaultName)
const mode = shallowRef<OrchestrationMode>('WORKFLOW'),
  setMode = refSetter(mode)
const builtin = shallowRef(false),
  setBuiltin = refSetter(builtin)
const slots = shallowRef<AgentPromptSlot[]>([]),
  setSlots = refSetter(slots)
const drafts = shallowRef<Record<string, string>>({}),
  setDrafts = refSetter(drafts)
const activeKey = shallowRef<string | null>(null),
  setActiveKey = refSetter(activeKey)
const loading = shallowRef(false),
  setLoading = refSetter(loading)
const saving = shallowRef(false),
  setSaving = refSetter(saving)
const load = async () => {
  if (!agentId.value) {
    return
  }
  setLoading(true)
  try {
    const config = await getAgentPrompts(agentId.value)
    setAgentName(config.agentName || '')
    setDefaultName(config.defaultAgentName || '默认助手')
    setMode(config.mode)
    setBuiltin(config.builtin)
    setSlots(config.slots || [])
    setDrafts(Object.fromEntries((config.slots || []).map((slot) => [slot.slotKey, slot.content || ''])))
    setActiveKey(
      (config.slots || []).find((slot) => slot.effective)?.slotKey || config.slots?.[0]?.slotKey || null
    )
  } catch (error) {
    toast.error(getErrorMessage(error, '加载提示词配置失败'))
  } finally {
    setLoading(false)
  }
}
const grouped = computed(() =>
  GROUP_ORDER.map((group) => ({
    group,
    slots: slots.value.filter((slot) => slot.group === group)
  })).filter((entry) => entry.slots.length > 0)
)
const activeSlot = computed(() => slots.value.find((slot) => slot.slotKey === activeKey.value) || null)
const draft = computed(() => (activeSlot.value ? (drafts.value[activeSlot.value.slotKey] ?? '') : ''))
const dirty = computed(() => Boolean(activeSlot.value) && draft.value !== (activeSlot.value?.content || ''))
const isDirty = (slot: AgentPromptSlot) => (drafts.value[slot.slotKey] ?? '') !== (slot.content || '')

// 占位符缺失后端会拒绝保存，这里边打边标出来，省一次失败往返
const missingPlaceholders = computed(() => {
  if (!activeSlot.value || !draft.value.trim()) {
    return []
  }
  return activeSlot.value.requiredPlaceholders.filter((placeholder) => !draft.value.includes(placeholder))
})
function updateDraft(event: Event) {
  const slot = activeSlot.value
  if (!slot) return
  const content = (event.target as HTMLTextAreaElement).value
  setDrafts(prev => ({ ...prev, [slot.slotKey]: content }))
}

const handleSave = async () => {
  const currentSlot = activeSlot.value
  if (!agentId.value || !currentSlot || builtin.value) {
    return
  }
  const content = drafts.value[currentSlot.slotKey] ?? ''
  setSaving(true)
  try {
    await saveAgentPrompt(agentId.value, currentSlot.slotKey, content)
    // 只回填当前槽位，整页重载会把其他槽位的草稿冲掉
    setSlots((prev) =>
      prev.map((slot) =>
        slot.slotKey === currentSlot.slotKey
          ? {
              ...slot,
              content
            }
          : slot
      )
    )
    toast.success(`「${currentSlot.displayName}」已保存`)
  } catch (error) {
    toast.error(getErrorMessage(error, '保存失败'))
  } finally {
    setSaving(false)
  }
}
const handleCopyDefault = async () => {
  const currentSlot = activeSlot.value
  if (!currentSlot) {
    return
  }
  try {
    const content = await getDefaultPrompt(currentSlot.slotKey)
    if (!content) {
      toast.error(`「${defaultName.value}」没有配置这条，无可填入的内容`)
      return
    }
    setDrafts((prev) => ({
      ...prev,
      [currentSlot.slotKey]: content
    }))
    toast.success(`已填入「${defaultName.value}」的内容，确认后点击保存`)
  } catch (error) {
    toast.error(getErrorMessage(error, '读取默认内容失败'))
  }
}
const handleRevert = () => {
  const currentSlot = activeSlot.value
  if (!currentSlot) {
    return
  }
  setDrafts((prev) => ({
    ...prev,
    [currentSlot.slotKey]: currentSlot.content || ''
  }))
}
const stats = computed(() => {
  const chars = draft.value.length
  const lines = draft.value ? draft.value.split('\n').length : 0
  return `${chars.toLocaleString('zh-CN')} 字 · ${lines} 行`
})
watchEffectWithCleanup(
  () => {
    void load()
  },
  () => [load]
)
watchEffectWithCleanup(
  () => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        if (dirty.value && !saving.value) {
          void handleSave()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  },
  () => [dirty.value, saving.value, handleSave]
)
</script>

<template>
  <div class="agent-prompt-page">
    <div class="admin-page-header agent-prompt-page__header">
      <div class="agent-prompt-section">
        <h1 class="admin-page-title agent-prompt-heading">{{ agentName || '提示词配置' }}</h1>
        <p class="admin-page-subtitle agent-prompt-heading">
          <AgentModeLabel :mode="mode" />{{
            builtin
              ? '这里是所有智能体的默认内容，不可编辑；如需调整请复制一份新建'
              : `清空即恢复为「${defaultName}」的内容，⌘/Ctrl + S 保存当前这条`
          }}
        </p>
      </div>
      <div class="admin-page-actions">
        <Button variant="outline" @click="() => void router.push({ name: 'Agents' })">
          <ArrowLeft class="agent-prompt-arrow-left" />
          返回列表
        </Button>
      </div>
    </div>
    <div class="agent-prompt-layout">
      <aside class="agent-prompt-rail">
        <div v-for="{ group, slots: groupSlots } in grouped" :key="group" class="agent-prompt-rail__group">
          <div class="agent-prompt-rail__group-title" :title="GROUP_HINT[group]">{{
            groupSlots[0].groupName
          }}</div>
          <button
            v-for="slot in groupSlots"
            :key="slot.slotKey"
            type="button"
            @click="() => setActiveKey(slot.slotKey)"
            :class="
              cn('agent-prompt-rail__item', slot.slotKey === activeKey && 'agent-prompt-rail__item--active')
            "
          >
            <span
              :class="
                cn('agent-prompt-dot', slot.effective ? 'agent-prompt-dot--on' : 'agent-prompt-dot--off')
              "
              :title="slot.effective ? '当前架构下生效' : slot.inactiveReason || '当前架构下不生效'"
            ></span>
            <span class="agent-prompt-marker">{{ slot.displayName }}</span>
            <template v-if="isDirty(slot)">
              <span class="agent-prompt-rail__flag" title="有未保存的改动">未保存</span>
            </template>
            <template v-else>
              <template v-if="Boolean((drafts[slot.slotKey] ?? slot.content ?? '').trim())"> </template>
              <template v-else>
                <span class="agent-prompt-rail__fallback" :title="`未自定义，沿用「${defaultName}」`"
                  >默认</span
                >
              </template>
            </template>
          </button>
        </div>
        <div class="agent-prompt-rail__legend">
          <span>
            <span class="agent-prompt-dot agent-prompt-dot--on"></span>
            当前架构下生效
          </span>
          <span>
            <span class="agent-prompt-dot agent-prompt-dot--off"></span>
            当前架构下不生效
          </span>
        </div>
      </aside>
      <section class="agent-prompt-pane">
        <template v-if="activeSlot">
          <header class="agent-prompt-pane__header">
            <div class="agent-prompt-row">
              <h2 class="agent-prompt-heading-2">{{ activeSlot.displayName }}</h2>
              <template v-if="activeSlot.effective">
                <Badge className="agent-prompt-badge">当前生效</Badge>
              </template>
              <template v-else>
                <Badge variant="secondary" className="agent-prompt-badge"
                  >当前不生效{{ activeSlot.inactiveReason ? `·${activeSlot.inactiveReason}` : '' }}</Badge
                >
              </template>
              <template v-if="draft.trim()"> </template>
              <template v-else>
                <Badge variant="outline" className="agent-prompt-badge">沿用{{ defaultName }}</Badge>
              </template>
              <template v-if="builtin">
                <span class="agent-prompt-label">
                  <Lock class="agent-prompt-lock" />
                  只读
                </span>
              </template>
            </div>
            <div class="agent-prompt-row-2">
              <Button
                variant="outline"
                size="sm"
                :disabled="builtin"
                @click="() => void handleCopyDefault()"
              >
                <Copy class="agent-prompt-copy" />
                填入默认内容
              </Button>
              <Button variant="outline" size="sm" :disabled="builtin || !dirty" @click="handleRevert">
                <RotateCcw class="agent-prompt-copy" />
                撤销改动
              </Button>
              <Button
                size="sm"
                className="admin-primary-gradient"
                :disabled="builtin || !dirty || saving"
                @click="() => void handleSave()"
              >
                <Save class="agent-prompt-copy" />
                {{ saving ? '保存中…' : '保存' }}
              </Button>
            </div>
          </header>
          <template v-if="activeSlot.editorHint">
            <div class="agent-prompt-pane__hint">
              <Info class="agent-prompt-info" />
              <span>{{ activeSlot.editorHint }}</span>
            </div>
          </template>
          <template v-if="activeSlot.requiredPlaceholders.length > 0">
            <div class="agent-prompt-pane__placeholders">
              <span class="agent-prompt-label-2">必需占位符</span>
              <code
                v-for="placeholder in activeSlot.requiredPlaceholders"
                :key="placeholder"
                :class="
                  cn(
                    'agent-prompt-placeholder',
                    missingPlaceholders.includes(placeholder) && 'agent-prompt-placeholder--missing'
                  )
                "
                >{{ placeholder }}</code
              >
              <template v-if="missingPlaceholders.length > 0">
                <span class="agent-prompt-label-3">缺失的占位符会导致保存被拒绝</span>
              </template>
            </div>
          </template>
          <Textarea
            :value="draft"
            :readOnly="builtin"
            :spellCheck="false"
            @input="updateDraft"
            :placeholder="builtin ? '内置智能体不可编辑' : `留空则沿用「${defaultName}」的这条内容`"
            className="agent-prompt-textarea agent-prompt-textarea-2"
          />
          <footer class="agent-prompt-pane__footer">
            <span>{{ stats }}</span>
            <span :class="cn(dirty ? 'agent-prompt-label-4' : 'agent-prompt-label-2')">{{
              dirty ? '有未保存的改动' : '已与服务端一致'
            }}</span>
          </footer>
        </template>
        <template v-else>
          <div class="agent-prompt-section-2">{{
            loading ? '加载中…' : '暂无可配置的提示词'
          }}</div>
        </template>
      </section>
    </div>
  </div>
</template>

<style scoped>
:where(.agent-prompt-section):is(.agent-prompt-section) {
  min-width: 0px;
}

:where(.agent-prompt-heading):is(.agent-prompt-heading) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:where(.agent-prompt-arrow-left):is(.agent-prompt-arrow-left) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.agent-prompt-marker):is(.agent-prompt-marker) {
  flex: 1 1 0%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:where(.agent-prompt-row):is(.agent-prompt-row) {
  display: flex;
  min-width: 0px;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

:where(.agent-prompt-heading-2):is(.agent-prompt-heading-2) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(15 23 42 / var(--tw-text-opacity, 1));
}

:where(.agent-prompt-badge):is(.agent-prompt-badge) {
  font-size: 11px;
  font-weight: 400;
}

:where(.agent-prompt-label):is(.agent-prompt-label) {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.agent-prompt-lock):is(.agent-prompt-lock) {
  height: 0.75rem;
  width: 0.75rem;
}

:where(.agent-prompt-row-2):is(.agent-prompt-row-2) {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.5rem;
}

:where(.agent-prompt-copy):is(.agent-prompt-copy) {
  margin-right: 0.375rem;
  height: 0.875rem;
  width: 0.875rem;
}

:where(.agent-prompt-info):is(.agent-prompt-info) {
  height: 0.875rem;
  width: 0.875rem;
  flex-shrink: 0;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.agent-prompt-label-2):is(.agent-prompt-label-2) {
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.agent-prompt-label-3):is(.agent-prompt-label-3) {
  --tw-text-opacity: 1;
  color: rgb(244 63 94 / var(--tw-text-opacity, 1));
}

:where(.agent-prompt-textarea-2):is(.agent-prompt-textarea-2) {
  flex: 1 1 0%;
  resize: none;
  border-radius: 0px;
  border-width: 0px;
  background-color: transparent;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 0.75rem;
  line-height: 1.625;
  --tw-shadow: 0 0 #0000;
  --tw-shadow-colored: 0 0 #0000;
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.agent-prompt-textarea-2):is(.agent-prompt-textarea-2):focus-visible {
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
}

:where(.agent-prompt-label-4):is(.agent-prompt-label-4) {
  --tw-text-opacity: 1;
  color: rgb(217 119 6 / var(--tw-text-opacity, 1));
}

:where(.agent-prompt-section-2):is(.agent-prompt-section-2) {
  display: flex;
  flex: 1 1 0%;
  align-items: center;
  justify-content: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}
</style>
