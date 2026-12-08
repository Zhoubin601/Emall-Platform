<script setup lang="ts">
defineOptions({
  name: 'AgentSkillEditPage',
  inheritAttrs: false
})
import { computed, shallowRef } from 'vue'
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Info, Save } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button.vue'
import { Checkbox } from '@/components/ui/checkbox.vue'
import { Input } from '@/components/ui/input.vue'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.vue'
import { Textarea } from '@/components/ui/textarea.vue'
import type { AgentSkillToolOption } from '@/services/agentSkillService'
import {
  createAgentSkill,
  getAgentSkill,
  getAgentSkillToolOptions,
  updateAgentSkill
} from '@/services/agentSkillService'
import { getErrorMessage } from '@/utils/error'
import { cn } from '@/lib/utils'
const SKILL_CODE_PATTERN = /^[a-z][a-z0-9_]{1,63}$/
const CONTENT_PLACEHOLDER = `## 什么时候用
员工说「我要请假」「帮我请个假」时按本手册办

## 办事步骤
1. 先问清楚请假类型、起止日期、事由，缺一项就追问，不要替用户猜
2. 用 leave_submit 提交申请，提交前会弹确认卡片给用户核对
3. 提交成功后把申请单号回给用户

## 注意
- 事假和年假的审批人不同，事假报直属主管，年假报 HR
- 用户没说清日期时不要按今天默认`
const emptyForm = {
  skillCode: '',
  name: '',
  description: '',
  content: '',
  toolIds: [] as string[],
  sortOrder: 0,
  enabled: true
}
const route = useRoute()
const skillId = computed(() => route.params.skillId as string | undefined)
const router = useRouter()
const creating = computed(() => !skillId.value || skillId.value === 'new')
const form = shallowRef({
    ...emptyForm
  }),
  setForm = refSetter(form)
const toolOptions = shallowRef<AgentSkillToolOption[]>([]),
  setToolOptions = refSetter(toolOptions)
const loading = shallowRef(true),
  setLoading = refSetter(loading)
const saving = shallowRef(false),
  setSaving = refSetter(saving)
const load = async () => {
  setLoading(true)
  try {
    const [options, skill] = await Promise.all([
      getAgentSkillToolOptions(),
      creating.value ? Promise.resolve(null) : getAgentSkill(skillId.value as string)
    ])
    setToolOptions(options)
    if (skill) {
      setForm({
        skillCode: skill.skillCode,
        name: skill.name,
        description: skill.description,
        content: skill.content || '',
        toolIds: skill.toolIds || [],
        sortOrder: skill.sortOrder ?? 0,
        enabled: skill.enabled ?? true
      })
    }
  } catch (error) {
    toast.error(getErrorMessage(error, '加载技能失败'))
  } finally {
    setLoading(false)
  }
}
// 工具已被别的技能收走时仍要能勾选：多个技能共用一个工具是允许的，这里只做提示
const takenBy = (option: AgentSkillToolOption) => {
  if (!option.referencedBySkillName) return null
  if (!creating.value && option.referencedBySkillName === form.value.name) return null
  return option.referencedBySkillName
}
const toggleTool = (toolId: string) => {
  setForm((prev) => ({
    ...prev,
    toolIds: prev.toolIds.includes(toolId)
      ? prev.toolIds.filter((id) => id !== toolId)
      : [...prev.toolIds, toolId]
  }))
}
const stats = computed(() => {
  const chars = form.value.content.length
  const lines = form.value.content ? form.value.content.split('\n').length : 0
  return `${chars.toLocaleString('zh-CN')} 字 · ${lines} 行`
})
const handleSave = async () => {
  const payload = {
    name: form.value.name.trim(),
    description: form.value.description.trim(),
    content: form.value.content.trim(),
    toolIds: form.value.toolIds,
    sortOrder: form.value.sortOrder,
    enabled: form.value.enabled
  }
  if (creating.value && !SKILL_CODE_PATTERN.test(form.value.skillCode.trim())) {
    toast.error('技能标识需为小写字母开头的字母、数字与下划线，长度 2~64')
    return
  }
  if (!payload.name) {
    toast.error('请填写技能名称')
    return
  }
  if (!payload.description) {
    toast.error('请填写适用场景，模型靠它判断何时该用这个技能')
    return
  }
  if (!payload.content) {
    toast.error('请填写技能正文')
    return
  }
  setSaving(true)
  try {
    if (creating.value) {
      await createAgentSkill({
        ...payload,
        skillCode: form.value.skillCode.trim()
      })
      toast.success('创建成功')
      void router.push({
        name: 'AgentSkills'
      })
      return
    }
    await updateAgentSkill(skillId.value as string, payload)
    toast.success('保存成功')
  } catch (error) {
    toast.error(getErrorMessage(error, '保存失败'))
  } finally {
    setSaving(false)
  }
}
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
        if (!saving.value) {
          void handleSave()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  },
  () => [handleSave, saving.value]
)
</script>

<template>
  <div class="agent-skill-page">
    <div class="admin-page-header agent-skill-page__header">
      <div class="agent-skill-edit-section">
        <h1 class="admin-page-title agent-skill-edit-heading">{{ creating ? '新建技能' : form.name || '技能配置' }}</h1>
        <p class="admin-page-subtitle agent-skill-edit-heading"
          >清单里只放名称和适用场景，模型判断对得上才展开正文，⌘/Ctrl + S 保存</p
        >
      </div>
      <div class="admin-page-actions">
        <Button variant="outline" @click="() => void router.push({ name: 'AgentSkills' })">
          <ArrowLeft class="agent-skill-edit-arrow-left" />
          返回列表
        </Button>
        <Button
          className="admin-primary-gradient"
          :disabled="saving || loading"
          @click="() => void handleSave()"
        >
          <Save class="agent-skill-edit-arrow-left" />
          {{ saving ? '保存中…' : '保存' }}
        </Button>
      </div>
    </div>
    <div class="agent-skill-layout">
      <aside class="agent-skill-side">
        <div class="agent-skill-field">
          <label class="agent-skill-field__label">技能名称 *</label>
          <Input
            :value="form.name"
            :onInput="
              (event: Event) =>
                setForm((prev) => ({ ...prev, name: (event.target as HTMLInputElement).value }))
            "
            placeholder="如：请假办理"
          />
        </div>
        <div class="agent-skill-field">
          <label class="agent-skill-field__label">技能标识 *</label>
          <Input
            :value="form.skillCode"
            :disabled="!creating"
            :onInput="
              (event: Event) =>
                setForm((prev) => ({ ...prev, skillCode: (event.target as HTMLInputElement).value }))
            "
            placeholder="如：leave_apply"
            className="agent-skill-edit-input"
          />
          <p class="agent-skill-field__hint">{{
            creating
              ? '模型加载正文时报的名字，小写字母开头，只能用字母、数字和下划线'
              : '创建后不可修改，改名等于换了一个技能'
          }}</p>
        </div>
        <div class="agent-skill-field">
          <label class="agent-skill-field__label">适用场景 *</label>
          <Textarea
            :value="form.description"
            :onInput="
              (event: Event) =>
                setForm((prev) => ({ ...prev, description: (event.target as HTMLInputElement).value }))
            "
            placeholder="如：员工要提交请假申请时用这个技能；只查假期余额不必加载，直接用 leave_query"
            className="agent-skill-edit-textarea"
          />
          <p class="agent-skill-field__hint"
            >这句话会随技能清单一起交给模型，它只凭这句判断要不要展开正文，写具体点</p
          >
        </div>
        <div class="agent-skill-edit-grid">
          <div class="agent-skill-field">
            <label class="agent-skill-field__label">排序</label>
            <Input
              type="number"
              :value="form.sortOrder"
              :onInput="
                (event: Event) =>
                  setForm((prev) => ({
                    ...prev,
                    sortOrder: Number((event.target as HTMLInputElement).value)
                  }))
              "
            />
          </div>
          <div class="agent-skill-field">
            <label class="agent-skill-field__label">状态</label>
            <Select
              :modelValue="form.enabled ? 'true' : 'false'"
              :onUpdate:modelValue="
                (value: 'true' | 'false') => setForm((prev) => ({ ...prev, enabled: value === 'true' }))
              "
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="true">启用</SelectItem>
                <SelectItem value="false">停用</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div class="agent-skill-field">
          <label class="agent-skill-field__label">
            配置为加载后解锁的工具
            <template v-if="form.toolIds.length > 0">
              <span class="agent-skill-edit-label"
                >{{ '已选 ' }}{{ form.toolIds.length }}{{ ' 个' }}</span
              >
            </template>
          </label>
          <p class="agent-skill-field__hint"
            >勾选的工具要先加载本手册才对模型可见。只勾不看手册就会调错的（写操作、参数要靠手册教怎么填的查询），
            手册会用到但自己就能调对的不要勾，正文按名字引用即可。例：leave_submit 勾，leave_query 不勾。
            列表来自意图树，工具是否挂载、调用前是否需要确认以 Agent 运行时为准</p
          >
          <div class="agent-skill-tools">
            <template v-if="toolOptions.length === 0">
              <p class="agent-skill-edit-text">{{
                loading ? '加载中…' : '意图树里还没有 MCP 节点，先去意图管理挂上工具'
              }}</p>
            </template>
            <template v-else>
              <label
                v-for="option in toolOptions"
                :key="option.toolId"
                :class="
                  cn(
                    'agent-skill-tool',
                    form.toolIds.includes(option.toolId) && 'agent-skill-tool--checked'
                  )
                "
              >
                <Checkbox
                  :modelValue="form.toolIds.includes(option.toolId)"
                  @update:modelValue="() => toggleTool(option.toolId)"
                  className="agent-skill-edit-checkbox"
                />
                <span class="agent-skill-edit-marker">
                  <span class="agent-skill-edit-label-2">{{ option.name }}</span>
                  <span class="agent-skill-edit-label-3">{{ option.toolId }}</span>
                  <template v-if="takenBy(option)">
                    <span class="agent-skill-edit-label-4"
                      >已由「{{ takenBy(option) }}」解锁</span
                    >
                  </template>
                </span>
              </label>
            </template>
          </div>
        </div>
      </aside>
      <section class="agent-skill-pane">
        <header class="agent-skill-pane__header">
          <h2 class="agent-skill-edit-heading-2">技能正文</h2>
          <span class="agent-skill-edit-label-5">Markdown</span>
        </header>
        <div class="agent-skill-pane__hint">
          <Info class="agent-skill-edit-info" />
          <span
            >写给模型看的办事手册：先说清楚什么情况下用，再按步骤写清先问什么、再调哪个工具、结果怎么回复</span
          >
        </div>
        <Textarea
          :value="form.content"
          :spellCheck="false"
          :onInput="
            (event: Event) =>
              setForm((prev) => ({ ...prev, content: (event.target as HTMLInputElement).value }))
          "
          :placeholder="CONTENT_PLACEHOLDER"
          className="agent-skill-textarea agent-skill-edit-textarea-2"
        />
        <footer class="agent-skill-pane__footer">
          <span>{{ stats }}</span>
          <span class="agent-skill-edit-label-6">正文只在模型主动加载时才进上下文</span>
        </footer>
      </section>
    </div>
  </div>
</template>

<style scoped>
:where(.agent-skill-edit-section):is(.agent-skill-edit-section) {
  min-width: 0px;
}

:where(.agent-skill-edit-heading):is(.agent-skill-edit-heading) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:where(.agent-skill-edit-arrow-left):is(.agent-skill-edit-arrow-left) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.agent-skill-edit-input):is(.agent-skill-edit-input) {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 0.75rem;
  line-height: 1rem;
}

:where(.agent-skill-edit-textarea):is(.agent-skill-edit-textarea) {
  height: 5rem;
  resize: none;
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:where(.agent-skill-edit-grid):is(.agent-skill-edit-grid) {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

:where(.agent-skill-edit-label):is(.agent-skill-edit-label) {
  margin-left: 0.5rem;
  font-size: 11px;
  font-weight: 400;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.agent-skill-edit-text):is(.agent-skill-edit-text) {
  padding-left: 0.25rem;
  padding-right: 0.25rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.agent-skill-edit-checkbox):is(.agent-skill-edit-checkbox) {
  margin-top: 0.125rem;
}

:where(.agent-skill-edit-marker):is(.agent-skill-edit-marker) {
  min-width: 0px;
  flex: 1 1 0%;
}

:where(.agent-skill-edit-label-2):is(.agent-skill-edit-label-2) {
  font-size: 13px;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(51 65 85 / var(--tw-text-opacity, 1));
}

:where(.agent-skill-edit-label-3):is(.agent-skill-edit-label-3) {
  margin-top: 0.125rem;
  display: block;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 11px;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.agent-skill-edit-label-4):is(.agent-skill-edit-label-4) {
  margin-top: 0.125rem;
  display: block;
  font-size: 11px;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.agent-skill-edit-heading-2):is(.agent-skill-edit-heading-2) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(15 23 42 / var(--tw-text-opacity, 1));
}

:where(.agent-skill-edit-label-5):is(.agent-skill-edit-label-5) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.agent-skill-edit-info):is(.agent-skill-edit-info) {
  height: 0.875rem;
  width: 0.875rem;
  flex-shrink: 0;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.agent-skill-edit-textarea-2):is(.agent-skill-edit-textarea-2) {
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

:where(.agent-skill-edit-textarea-2):is(.agent-skill-edit-textarea-2):focus-visible {
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(0px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
}

:where(.agent-skill-edit-label-6):is(.agent-skill-edit-label-6) {
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}
</style>
