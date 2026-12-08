<script setup lang="ts">
defineOptions({
  name: 'AgentProfilePage',
  inheritAttrs: false
})
import { shallowRef } from 'vue'
import { refSetter, watchEffectWithCleanup } from '@/composables/component'
import { useRouter } from 'vue-router'
import { Clock, Layers, MoreHorizontal, Pencil, Plus, RefreshCw, Settings2, Trash2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { Button } from '@/components/ui/button.vue'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog.vue'
import { Badge } from '@/components/ui/badge.vue'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog.vue'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu.vue'
import { Input } from '@/components/ui/input.vue'
import { Textarea } from '@/components/ui/textarea.vue'
import type { OrchestrationMode, AgentProfile } from '@/services/agentProfileService'
import {
  activateAgentProfile,
  createAgentProfile,
  deleteAgentProfile,
  getAgentProfiles,
  updateAgentProfile
} from '@/services/agentProfileService'
import { getErrorMessage } from '@/utils/error'
import RelativeTime from '@/components/common/RelativeTime.vue'
import { AGENT_AVATARS, AgentAvatar, randomAvatarKey } from './AgentAvatar.vue'
import { AgentModeLabel, OTHER_MODE_LABEL } from './AgentModeLabel.vue'
import { cn } from '@/lib/utils'
const emptyForm = {
  name: '',
  description: '',
  avatar: AGENT_AVATARS[0].key
}

// 分母只数当前架构跑得到的槽位，另一模式的预写内容不进分子，免得"已自定义 1"其实一条都不会变
function coverage(agent: AgentProfile, mode: OrchestrationMode, total: number) {
  const effective = agent.effectiveSlots ?? 0
  const pending = agent.inactiveSlots ?? 0
  // 分数只在"改了一部分"时才有意义，全配和全默认直接说人话
  let label: string
  if (agent.builtin) {
    // 内置助手本身就是默认，说它"自定义"了几条是错的
    label = `已配置 ${effective}/${total}`
  } else if (effective === total) {
    label = '全部自定义'
  } else if (effective === 0 && pending === 0) {
    label = '全部沿用默认'
  } else {
    label = `已自定义 ${effective}/${total}`
  }
  // 卡片一行只有两百来像素，跨模式那句话塞不下，压成 +N 徽标挂 title
  return {
    label,
    pending,
    hint: `另有 ${pending} 条已填写，仅 ${OTHER_MODE_LABEL[mode]} 架构下生效`
  }
}
const router = useRouter()
const agents = shallowRef<AgentProfile[]>([]),
  setAgents = refSetter(agents)
const mode = shallowRef<OrchestrationMode>('WORKFLOW'),
  setMode = refSetter(mode)
const slotTotal = shallowRef(0),
  setSlotTotal = refSetter(slotTotal)
const loading = shallowRef(false),
  setLoading = refSetter(loading)
const dialog = shallowRef<{
    open: boolean
    target: AgentProfile | null
  }>({
    open: false,
    target: null
  }),
  setDialog = refSetter(dialog)
const form = shallowRef({
    ...emptyForm
  }),
  setForm = refSetter(form)
const submitting = shallowRef(false),
  setSubmitting = refSetter(submitting)
const activatingId = shallowRef<string | null>(null),
  setActivatingId = refSetter(activatingId)
const deleteTarget = shallowRef<AgentProfile | null>(null),
  setDeleteTarget = refSetter(deleteTarget)
const load = async () => {
  setLoading(true)
  try {
    const result = await getAgentProfiles()
    setAgents(result.agents || [])
    setMode(result.mode)
    setSlotTotal(result.effectiveSlotTotal ?? 0)
  } catch (error) {
    toast.error(getErrorMessage(error, '加载智能体列表失败'))
  } finally {
    setLoading(false)
  }
}
const openCreate = () => {
  setForm({
    ...emptyForm,
    avatar: randomAvatarKey()
  })
  setDialog({
    open: true,
    target: null
  })
}
const openEdit = (agent: AgentProfile) => {
  setForm({
    name: agent.name,
    description: agent.description || '',
    avatar: agent.avatar || randomAvatarKey()
  })
  setDialog({
    open: true,
    target: agent
  })
}
const handleSubmit = async () => {
  if (!form.value.name.trim()) {
    toast.error('请填写智能体名称')
    return
  }
  setSubmitting(true)
  try {
    const payload = {
      name: form.value.name.trim(),
      description: form.value.description.trim() || null,
      avatar: form.value.avatar
    }
    if (dialog.value.target) {
      await updateAgentProfile(dialog.value.target.id, payload)
      toast.success('已更新')
    } else {
      await createAgentProfile(payload)
      toast.success('已创建，接下来配置提示词')
    }
    setDialog({
      open: false,
      target: null
    })
    await load()
  } catch (error) {
    toast.error(getErrorMessage(error, '保存失败'))
  } finally {
    setSubmitting(false)
  }
}
const handleActivate = async (agent: AgentProfile) => {
  setActivatingId(agent.id)
  try {
    await activateAgentProfile(agent.id)
    toast.success(`已激活「${agent.name}」，立即对全部会话生效`)
    await load()
  } catch (error) {
    toast.error(getErrorMessage(error, '激活失败'))
  } finally {
    setActivatingId(null)
  }
}
const handleDelete = async () => {
  if (!deleteTarget.value) {
    return
  }
  try {
    await deleteAgentProfile(deleteTarget.value.id)
    toast.success('已删除')
    setDeleteTarget(null)
    await load()
  } catch (error) {
    toast.error(getErrorMessage(error, '删除失败'))
  }
}
watchEffectWithCleanup(
  () => {
    void load()
  },
  () => [load]
)
</script>

<template>
  <div class="admin-page">
    <div class="admin-page-header">
      <div>
        <h1 class="admin-page-title">智能体管理</h1>
        <p class="admin-page-subtitle">
          <AgentModeLabel :mode="mode" />管理面向用户的智能体配置，同一时间仅一个智能体生效
        </p>
      </div>
      <div class="admin-page-actions">
        <Button variant="outline" @click="() => void load()" :disabled="loading">
          <RefreshCw :class="cn('agent-profile-refresh-cw', loading && 'agent-profile-refresh-cw-2')" />
          刷新
        </Button>
        <Button className="admin-primary-gradient" @click="openCreate">
          <Plus class="agent-profile-refresh-cw" />
          新建智能体
        </Button>
      </div>
    </div>
    <div class="agent-grid">
      <template v-if="loading && agents.length === 0">
        <div v-for="index in [0, 1, 2]" :key="index" class="agent-card agent-card--skeleton"></div>
      </template>
      <template v-else>
        <article
          v-for="agent in agents"
          :key="agent.id"
          :class="cn('agent-card', agent.active && 'agent-card--active')"
        >
          <header class="agent-profile-header">
            <AgentAvatar :avatar="agent.avatar" :seed="agent.id" />
            <div class="agent-profile-section">
              <div class="agent-profile-row">
                <h2 class="agent-profile-heading">{{ agent.name }}</h2>
                <template v-if="agent.builtin">
                  <Badge variant="secondary" className="agent-profile-badge">内置</Badge>
                </template>
              </div>
              <p class="agent-card__desc">{{ agent.description || '未填写描述' }}</p>
            </div>
            <template v-if="agent.active">
              <span class="agent-card__live">
                <span class="agent-card__live-dot"></span>
                生效中
              </span>
            </template>
          </header>
          <div class="agent-card__meta">
            <template v-if="slotTotal">
              <span class="agent-card__chip">
                <Layers class="agent-profile-layers" />
                {{ coverage(agent, mode, slotTotal).label }}
                <template v-if="coverage(agent, mode, slotTotal).pending">
                  <span class="agent-card__pending" :title="coverage(agent, mode, slotTotal).hint"
                    >+{{ coverage(agent, mode, slotTotal).pending }}</span
                  >
                </template>
              </span>
            </template>
            <span class="agent-card__chip">
              <Clock class="agent-profile-layers" />
              <RelativeTime :value="agent.updateTime" className="agent-profile-relative-time" />
            </span>
          </div>
          <footer class="agent-profile-row">
            <Button
              size="sm"
              variant="outline"
              className="agent-profile-button"
              @click="() => void router.push({ name: 'AgentPrompts', params: { agentId: agent.id } })"
            >
              <Settings2 class="agent-profile-settings2" />
              配置提示词
            </Button>
            <template v-if="agent.active"> </template>
            <template v-else>
              <Button
                size="sm"
                className="admin-primary-gradient"
                :disabled="activatingId === agent.id"
                @click="() => void handleActivate(agent)"
                >{{ activatingId === agent.id ? '激活中…' : '设为生效' }}</Button
              >
            </template>
            <template v-if="agent.builtin"> </template>
            <template v-else>
              <DropdownMenu>
                <DropdownMenuTrigger :asChild="true">
                  <Button variant="ghost" size="sm" className="agent-profile-button-2" aria-label="更多操作">
                    <MoreHorizontal class="agent-profile-more-horizontal" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem @click="() => openEdit(agent)">
                    <Pencil class="agent-profile-pencil" />
                    编辑名称描述
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="agent-profile-dropdown-menu-item"
                    @click="() => setDeleteTarget(agent)"
                  >
                    <Trash2 class="agent-profile-pencil" />
                    删除
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </template>
          </footer>
        </article>
      </template>
      <template v-if="loading && agents.length === 0"> </template>
      <template v-else>
        <button type="button" class="agent-card agent-card--add" @click="openCreate">
          <span class="agent-card__add-icon">
            <Plus class="agent-profile-plus" />
          </span>
          <span class="agent-profile-label">新建智能体</span>
          <span class="agent-profile-label-2">先整套沿用「默认助手」，你改哪条生效哪条</span>
        </button>
      </template>
    </div>
    <Dialog
      :open="dialog.open"
      :onUpdate:open="(open: boolean) => setDialog((prev) => ({ ...prev, open }))"
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{{ dialog.target ? '编辑智能体' : '新建智能体' }}</DialogTitle>
          <DialogDescription
            >新建后整套沿用「默认助手」，你改哪条生效哪条；知识库与工具边界仍由意图树决定，不随人设走</DialogDescription
          >
        </DialogHeader>
        <div class="agent-profile-stack">
          <div class="agent-profile-stack-2">
            <label class="agent-profile-label-3">头像</label>
            <div class="agent-profile-row-2">
              <button
                v-for="preset in AGENT_AVATARS"
                :key="preset.key"
                type="button"
                :aria-label="preset.key"
                :aria-pressed="form.avatar === preset.key"
                @click="() => setForm((prev) => ({ ...prev, avatar: preset.key }))"
                :class="
                  cn(
                    'agent-profile-button-3',
                    form.avatar === preset.key && 'agent-profile-button-4'
                  )
                "
              >
                <AgentAvatar
                  :avatar="preset.key"
                  className="agent-profile-agent-avatar"
                  iconClassName="agent-profile-more-horizontal"
                />
              </button>
            </div>
          </div>
          <div class="agent-profile-stack-2">
            <label class="agent-profile-label-3">名称</label>
            <Input
              :value="form.name"
              :onInput="
                (event: Event) =>
                  setForm((prev) => ({ ...prev, name: (event.target as HTMLInputElement).value }))
              "
              placeholder="如：智能客服 / 购物助手"
            />
          </div>
          <div class="agent-profile-stack-2">
            <label class="agent-profile-label-3">描述</label>
            <Textarea
              :value="form.description"
              :onInput="
                (event: Event) =>
                  setForm((prev) => ({ ...prev, description: (event.target as HTMLInputElement).value }))
              "
              placeholder="这个智能体面向什么场景"
              className="agent-form-textarea agent-profile-textarea"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" @click="() => setDialog({ open: false, target: null })">取消</Button>
          <Button
            className="admin-primary-gradient"
            @click="() => void handleSubmit()"
            :disabled="submitting"
            >保存</Button
          >
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <AlertDialog
      :open="Boolean(deleteTarget)"
      :onUpdate:open="(open: boolean) => !open && setDeleteTarget(null)"
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>删除智能体</AlertDialogTitle>
          <AlertDialogDescription
            >将删除「{{ deleteTarget?.name }}」及其全部提示词，该操作不可撤销</AlertDialogDescription
          >
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction @click="() => void handleDelete()">删除</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

<style scoped>
:where(.agent-profile-refresh-cw):is(.agent-profile-refresh-cw) {
  margin-right: 0.5rem;
  height: 1rem;
  width: 1rem;
}

:where(.agent-profile-refresh-cw-2):is(.agent-profile-refresh-cw-2) {
  animation: spin 1s linear infinite;
}

:where(.agent-profile-header):is(.agent-profile-header) {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
}

:where(.agent-profile-section):is(.agent-profile-section) {
  min-width: 0px;
  flex: 1 1 0%;
}

:where(.agent-profile-row):is(.agent-profile-row) {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:where(.agent-profile-heading):is(.agent-profile-heading) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 15px;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(15 23 42 / var(--tw-text-opacity, 1));
}

:where(.agent-profile-badge):is(.agent-profile-badge) {
  flex-shrink: 0;
  line-height: 1.5;
  font-size: 11px;
  font-weight: 400;
}

:where(.agent-profile-layers):is(.agent-profile-layers) {
  height: 0.75rem;
  width: 0.75rem;
  flex-shrink: 0;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.agent-profile-relative-time):is(.agent-profile-relative-time) {
  font-size: 11px;
}

:where(.agent-profile-button):is(.agent-profile-button) {
  flex: 1 1 0%;
}

:where(.agent-profile-settings2):is(.agent-profile-settings2) {
  margin-right: 0.375rem;
  height: 0.875rem;
  width: 0.875rem;
}

:where(.agent-profile-button-2):is(.agent-profile-button-2) {
  padding-left: 0.5rem;
  padding-right: 0.5rem;
}

:where(.agent-profile-more-horizontal):is(.agent-profile-more-horizontal) {
  height: 1rem;
  width: 1rem;
}

:where(.agent-profile-pencil):is(.agent-profile-pencil) {
  margin-right: 0.5rem;
  height: 0.875rem;
  width: 0.875rem;
}

:where(.agent-profile-dropdown-menu-item):is(.agent-profile-dropdown-menu-item) {
  color: hsl(var(--destructive));
}

:where(.agent-profile-dropdown-menu-item):is(.agent-profile-dropdown-menu-item):focus {
  color: hsl(var(--destructive));
}

:where(.agent-profile-plus):is(.agent-profile-plus) {
  height: 1.25rem;
  width: 1.25rem;
}

:where(.agent-profile-label):is(.agent-profile-label) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  --tw-text-opacity: 1;
  color: rgb(71 85 105 / var(--tw-text-opacity, 1));
}

:where(.agent-profile-label-2):is(.agent-profile-label-2) {
  font-size: 0.75rem;
  line-height: 1rem;
  --tw-text-opacity: 1;
  color: rgb(148 163 184 / var(--tw-text-opacity, 1));
}

:where(.agent-profile-stack):is(.agent-profile-stack) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(1rem * var(--tw-space-y-reverse));
}

:where(.agent-profile-stack-2):is(.agent-profile-stack-2) :deep(> :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:where(.agent-profile-label-3):is(.agent-profile-label-3) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
}

:where(.agent-profile-row-2):is(.agent-profile-row-2) {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

:where(.agent-profile-button-3):is(.agent-profile-button-3) {
  display: inline-flex;
  border-radius: 0.75rem;
  border-width: 2px;
  border-color: transparent;
  padding: 0.125rem;
  transition-property: transform;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.agent-profile-button-3):is(.agent-profile-button-3):hover {
  --tw-scale-x: 1.05;
  --tw-scale-y: 1.05;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:where(.agent-profile-button-4):is(.agent-profile-button-4) {
  --tw-border-opacity: 1;
  border-color: rgb(99 102 241 / var(--tw-border-opacity, 1));
}

:where(.agent-profile-agent-avatar):is(.agent-profile-agent-avatar) {
  height: 2rem;
  width: 2rem;
  border-radius: 10px;
}

:where(.agent-profile-textarea):is(.agent-profile-textarea) {
  min-height: 96px;
}

@keyframes spin {
    to {
        transform: rotate(360deg)
    }
}
</style>
