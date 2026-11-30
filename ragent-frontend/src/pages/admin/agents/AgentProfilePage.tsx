import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, shallowRef } from "vue";
import { useNavigate } from "@/router/navigation";
import { Clock, Layers, MoreHorizontal, Pencil, Plus, RefreshCw, Settings2, Trash2 } from "lucide-vue-next";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { OrchestrationMode, AgentProfile } from "@/services/agentProfileService";
import { activateAgentProfile, createAgentProfile, deleteAgentProfile, getAgentProfiles, updateAgentProfile } from "@/services/agentProfileService";
import { getErrorMessage } from "@/utils/error";
import { RelativeTime } from "@/components/RelativeTime";
import { AGENT_AVATARS, AgentAvatar, randomAvatarKey } from "@/components/admin/AgentAvatar";
import { AgentModeLabel, OTHER_MODE_LABEL } from "@/components/admin/AgentModeLabel";
import { cn } from "@/lib/utils";
const emptyForm = {
  name: "",
  description: "",
  avatar: AGENT_AVATARS[0].key
};

// 分母只数当前架构跑得到的槽位，另一模式的预写内容不进分子，免得"已自定义 1"其实一条都不会变
function coverage(agent: AgentProfile, mode: OrchestrationMode, total: number) {
  const effective = agent.effectiveSlots ?? 0;
  const pending = agent.inactiveSlots ?? 0;
  // 分数只在"改了一部分"时才有意义，全配和全默认直接说人话
  let label: string;
  if (agent.builtin) {
    // 内置助手本身就是默认，说它"自定义"了几条是错的
    label = `已配置 ${effective}/${total}`;
  } else if (effective === total) {
    label = "全部自定义";
  } else if (effective === 0 && pending === 0) {
    label = "全部沿用默认";
  } else {
    label = `已自定义 ${effective}/${total}`;
  }
  // 卡片一行只有两百来像素，跨模式那句话塞不下，压成 +N 徽标挂 title
  return {
    label,
    pending,
    hint: `另有 ${pending} 条已填写，仅 ${OTHER_MODE_LABEL[mode]} 架构下生效`
  };
}
export const AgentProfilePage = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const navigate = useNavigate();
  const agents = shallowRef<AgentProfile[]>([]),
    setAgents = refSetter(agents);
  const mode = shallowRef<OrchestrationMode>("WORKFLOW"),
    setMode = refSetter(mode);
  const slotTotal = shallowRef(0),
    setSlotTotal = refSetter(slotTotal);
  const loading = shallowRef(false),
    setLoading = refSetter(loading);
  const dialog = shallowRef<{
      open: boolean;
      target: AgentProfile | null;
    }>({
      open: false,
      target: null
    }),
    setDialog = refSetter(dialog);
  const form = shallowRef({ ...emptyForm }),
    setForm = refSetter(form);
  const submitting = shallowRef(false),
    setSubmitting = refSetter(submitting);
  const activatingId = shallowRef<string | null>(null),
    setActivatingId = refSetter(activatingId);
  const deleteTarget = shallowRef<AgentProfile | null>(null),
    setDeleteTarget = refSetter(deleteTarget);
  const load = async () => {
    setLoading(true);
    try {
      const result = await getAgentProfiles();
      setAgents(result.agents || []);
      setMode(result.mode);
      setSlotTotal(result.effectiveSlotTotal ?? 0);
    } catch (error) {
      toast.error(getErrorMessage(error, "加载智能体列表失败"));
    } finally {
      setLoading(false);
    }
  };
  const openCreate = () => {
    setForm({
      ...emptyForm,
      avatar: randomAvatarKey()
    });
    setDialog({
      open: true,
      target: null
    });
  };
  const openEdit = (agent: AgentProfile) => {
    setForm({
      name: agent.name,
      description: agent.description || "",
      avatar: agent.avatar || randomAvatarKey()
    });
    setDialog({
      open: true,
      target: agent
    });
  };
  const handleSubmit = async () => {
    if (!form.value.name.trim()) {
      toast.error("请填写智能体名称");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        name: form.value.name.trim(),
        description: form.value.description.trim() || null,
        avatar: form.value.avatar
      };
      if (dialog.value.target) {
        await updateAgentProfile(dialog.value.target.id, payload);
        toast.success("已更新");
      } else {
        await createAgentProfile(payload);
        toast.success("已创建，接下来配置提示词");
      }
      setDialog({
        open: false,
        target: null
      });
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error, "保存失败"));
    } finally {
      setSubmitting(false);
    }
  };
  const handleActivate = async (agent: AgentProfile) => {
    setActivatingId(agent.id);
    try {
      await activateAgentProfile(agent.id);
      toast.success(`已激活「${agent.name}」，立即对全部会话生效`);
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error, "激活失败"));
    } finally {
      setActivatingId(null);
    }
  };
  const handleDelete = async () => {
    if (!deleteTarget.value) {
      return;
    }
    try {
      await deleteAgentProfile(deleteTarget.value.id);
      toast.success("已删除");
      setDeleteTarget(null);
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error, "删除失败"));
    }
  };
  watchEffectWithCleanup(() => {
    void load();
  }, () => [load]);
  return () => {
    return <div class="admin-page">
      <div class="admin-page-header">
        <div>
          <h1 class="admin-page-title">智能体管理</h1>
          <p class="admin-page-subtitle">
            <AgentModeLabel mode={mode.value} />
            管理面向用户的智能体配置，同一时间仅一个智能体生效
          </p>
        </div>
        <div class="admin-page-actions">
          <Button variant="outline" onClick={() => void load()} disabled={loading.value} v-slots={{
            default: () => [<RefreshCw class={cn("mr-2 h-4 w-4", loading.value && "animate-spin")} />, "\u5237\u65B0"]
          }} />
          <Button className="admin-primary-gradient" onClick={openCreate} v-slots={{
            default: () => [<Plus class="mr-2 h-4 w-4" />, "\u65B0\u5EFA\u667A\u80FD\u4F53"]
          }} />
        </div>
      </div>

      <div class="agent-grid">
        {loading.value && agents.value.length === 0 ? [0, 1, 2].map(index => <div key={index} class="agent-card agent-card--skeleton" />) : agents.value.map(agent => {
          const activating = activatingId.value === agent.id;
          const slots = coverage(agent, mode.value, slotTotal.value);
          return <article key={agent.id} class={cn("agent-card", agent.active && "agent-card--active")}>
                  <header class="flex items-start gap-3">
                    <AgentAvatar avatar={agent.avatar} seed={agent.id} />
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-2">
                        <h2 class="truncate text-[15px] font-semibold text-slate-900">
                          {agent.name}
                        </h2>
                        {agent.builtin ? <Badge variant="secondary" className="shrink-0 text-[11px] font-normal" v-slots={{
                    default: () => ["\u5185\u7F6E"]
                  }} /> : null}
                      </div>
                      <p class="agent-card__desc">{agent.description || "未填写描述"}</p>
                    </div>
                    {agent.active ? <span class="agent-card__live">
                        <span class="agent-card__live-dot" />
                        生效中
                      </span> : null}
                  </header>

                  <div class="agent-card__meta">
                    {slotTotal.value ? <span class="agent-card__chip">
                        <Layers class="h-3 w-3 shrink-0 text-slate-400" />
                        {slots.label}
                        {slots.pending ? <span class="agent-card__pending" title={slots.hint}>
                            +{slots.pending}
                          </span> : null}
                      </span> : null}
                    <span class="agent-card__chip">
                      {/* 时钟图标已经说明这是时间，再写「更新 · 」白占 32px，跨年时间戳会把胶囊挤换行 */}
                      <Clock class="h-3 w-3 shrink-0 text-slate-400" />
                      <RelativeTime value={agent.updateTime} className="text-[11px]" />
                    </span>
                  </div>

                  <footer class="flex items-center gap-2">
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => navigate(`/admin/agents/${agent.id}`)} v-slots={{
                default: () => [<Settings2 class="mr-1.5 h-3.5 w-3.5" />, "\u914D\u7F6E\u63D0\u793A\u8BCD"]
              }} />
                    {agent.active ? null : <Button size="sm" className="admin-primary-gradient" disabled={activating} onClick={() => void handleActivate(agent)} v-slots={{
                default: () => [activating ? "激活中…" : "设为生效"]
              }} />}
                    {agent.builtin ? null : <DropdownMenu v-slots={{
                default: () => [<DropdownMenuTrigger asChild v-slots={{
                  default: () => [<Button variant="ghost" size="sm" className="px-2" aria-label="更多操作" v-slots={{
                    default: () => [<MoreHorizontal class="h-4 w-4" />]
                  }} />]
                }} />, <DropdownMenuContent align="end" v-slots={{
                  default: () => [<DropdownMenuItem onClick={() => openEdit(agent)} v-slots={{
                    default: () => [<Pencil class="mr-2 h-3.5 w-3.5" />, "\u7F16\u8F91\u540D\u79F0\u63CF\u8FF0"]
                  }} />, <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleteTarget(agent)} v-slots={{
                    default: () => [<Trash2 class="mr-2 h-3.5 w-3.5" />, "\u5220\u9664"]
                  }} />]
                }} />]
              }} />}
                  </footer>
                </article>;
        })}

        {loading.value && agents.value.length === 0 ? null : <button type="button" class="agent-card agent-card--add" onClick={openCreate}>
            <span class="agent-card__add-icon">
              <Plus class="h-5 w-5" />
            </span>
            <span class="text-sm font-medium text-slate-600">新建智能体</span>
            <span class="text-xs text-slate-400">先整套沿用「默认助手」，你改哪条生效哪条</span>
          </button>}
      </div>

      <Dialog open={dialog.value.open} onUpdate:open={open => setDialog(prev => ({
        ...prev,
        open
      }))} v-slots={{
        default: () => [<DialogContent v-slots={{
          default: () => [<DialogHeader v-slots={{
            default: () => [<DialogTitle v-slots={{
              default: () => [dialog.value.target ? "编辑智能体" : "新建智能体"]
            }} />, <DialogDescription v-slots={{
              default: () => ["\u65B0\u5EFA\u540E\u6574\u5957\u6CBF\u7528\u300C\u9ED8\u8BA4\u52A9\u624B\u300D\uFF0C\u4F60\u6539\u54EA\u6761\u751F\u6548\u54EA\u6761\uFF1B\u77E5\u8BC6\u5E93\u4E0E\u5DE5\u5177\u8FB9\u754C\u4ECD\u7531\u610F\u56FE\u6811\u51B3\u5B9A\uFF0C\u4E0D\u968F\u4EBA\u8BBE\u8D70"]
            }} />]
          }} />, <div class="space-y-4">
            <div class="space-y-2">
              <label class="text-sm font-medium">头像</label>
              <div class="flex flex-wrap gap-1.5">
                {AGENT_AVATARS.map(preset => <button key={preset.key} type="button" aria-label={preset.key} aria-pressed={form.value.avatar === preset.key} onClick={() => setForm(prev => ({
                  ...prev,
                  avatar: preset.key
                }))} class={cn("inline-flex rounded-xl border-2 border-transparent p-0.5 transition-transform hover:scale-105", form.value.avatar === preset.key && "border-indigo-500")}>
                    <AgentAvatar avatar={preset.key} className="h-8 w-8 rounded-[10px]" iconClassName="h-4 w-4" />
                  </button>)}
              </div>
            </div>
            <div class="space-y-2">
              <label class="text-sm font-medium">名称</label>
              <Input value={form.value.name} onInput={event => setForm(prev => ({
                ...prev,
                name: (event.target as HTMLInputElement).value
              }))} placeholder="如：智能客服 / 购物助手" />
            </div>
            <div class="space-y-2">
              <label class="text-sm font-medium">描述</label>
              <Textarea value={form.value.description} onInput={event => setForm(prev => ({
                ...prev,
                description: (event.target as HTMLInputElement).value
              }))} placeholder="这个智能体面向什么场景" className="agent-form-textarea min-h-[96px]" />
            </div>
          </div>, <DialogFooter v-slots={{
            default: () => [<Button variant="outline" onClick={() => setDialog({
              open: false,
              target: null
            })} v-slots={{
              default: () => ["\u53D6\u6D88"]
            }} />, <Button className="admin-primary-gradient" onClick={() => void handleSubmit()} disabled={submitting.value} v-slots={{
              default: () => ["\u4FDD\u5B58"]
            }} />]
          }} />]
        }} />]
      }} />

      <AlertDialog open={Boolean(deleteTarget.value)} onUpdate:open={open => !open && setDeleteTarget(null)} v-slots={{
        default: () => [<AlertDialogContent v-slots={{
          default: () => [<AlertDialogHeader v-slots={{
            default: () => [<AlertDialogTitle v-slots={{
              default: () => ["\u5220\u9664\u667A\u80FD\u4F53"]
            }} />, <AlertDialogDescription v-slots={{
              default: () => ["\u5C06\u5220\u9664\u300C", deleteTarget.value?.name, "\u300D\u53CA\u5176\u5168\u90E8\u63D0\u793A\u8BCD\uFF0C\u8BE5\u64CD\u4F5C\u4E0D\u53EF\u64A4\u9500"]
            }} />]
          }} />, <AlertDialogFooter v-slots={{
            default: () => [<AlertDialogCancel v-slots={{
              default: () => ["\u53D6\u6D88"]
            }} />, <AlertDialogAction onClick={() => void handleDelete()} v-slots={{
              default: () => ["\u5220\u9664"]
            }} />]
          }} />]
        }} />]
      }} />
    </div>;
  };
}, {
  name: "AgentProfilePage",
  inheritAttrs: false,
  props: []
});
