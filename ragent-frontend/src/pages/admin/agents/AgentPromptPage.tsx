import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { useNavigate, useParams } from "@/router/navigation";
import { ArrowLeft, Copy, Info, Lock, RotateCcw, Save } from "lucide-vue-next";
import { toast } from "vue-sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import type { OrchestrationMode, AgentPromptSlot, SlotGroup } from "@/services/agentProfileService";
import { getAgentPrompts, getDefaultPrompt, saveAgentPrompt } from "@/services/agentProfileService";
import { getErrorMessage } from "@/utils/error";
import { AgentModeLabel } from "@/components/admin/AgentModeLabel";
import { cn } from "@/lib/utils";
const GROUP_ORDER: SlotGroup[] = ["WORKFLOW", "AGENT", "COMMON"];
const GROUP_HINT: Record<SlotGroup, string> = {
  WORKFLOW: "仅 WorkFlow 架构下生效",
  AGENT: "仅 Agent 架构下生效",
  COMMON: "两种架构下都生效"
};
export const AgentPromptPage = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const _params = useParams<{
    agentId: string;
  }>();
  const navigate = useNavigate();
  const agentName = shallowRef(""),
    setAgentName = refSetter(agentName);
  const defaultName = shallowRef("默认助手"),
    setDefaultName = refSetter(defaultName);
  const mode = shallowRef<OrchestrationMode>("WORKFLOW"),
    setMode = refSetter(mode);
  const builtin = shallowRef(false),
    setBuiltin = refSetter(builtin);
  const slots = shallowRef<AgentPromptSlot[]>([]),
    setSlots = refSetter(slots);
  const drafts = shallowRef<Record<string, string>>({}),
    setDrafts = refSetter(drafts);
  const activeKey = shallowRef<string | null>(null),
    setActiveKey = refSetter(activeKey);
  const loading = shallowRef(false),
    setLoading = refSetter(loading);
  const saving = shallowRef(false),
    setSaving = refSetter(saving);
  const load = async () => {
    if (!_params.agentId) {
      return;
    }
    setLoading(true);
    try {
      const config = await getAgentPrompts(_params.agentId);
      setAgentName(config.agentName || "");
      setDefaultName(config.defaultAgentName || "默认助手");
      setMode(config.mode);
      setBuiltin(config.builtin);
      setSlots(config.slots || []);
      setDrafts(Object.fromEntries((config.slots || []).map(slot => [slot.slotKey, slot.content || ""])));
      setActiveKey((config.slots || []).find(slot => slot.effective)?.slotKey || config.slots?.[0]?.slotKey || null);
    } catch (error) {
      toast.error(getErrorMessage(error, "加载提示词配置失败"));
    } finally {
      setLoading(false);
    }
  };
  const grouped = computed(() => GROUP_ORDER.map(group => ({
    group,
    slots: slots.value.filter(slot => slot.group === group)
  })).filter(entry => entry.slots.length > 0));
  const activeSlot = computed(() => slots.value.find(slot => slot.slotKey === activeKey.value) || null);
  const draft = computed(() => activeSlot.value ? drafts.value[activeSlot.value.slotKey] ?? "" : "");
  const dirty = computed(() => Boolean(activeSlot.value) && draft.value !== (activeSlot.value?.content || ""));
  const isDirty = (slot: AgentPromptSlot) => (drafts.value[slot.slotKey] ?? "") !== (slot.content || "");

  // 占位符缺失后端会拒绝保存，这里边打边标出来，省一次失败往返
  const missingPlaceholders = computed(() => {
    if (!activeSlot.value || !draft.value.trim()) {
      return [];
    }
    return activeSlot.value.requiredPlaceholders.filter(placeholder => !draft.value.includes(placeholder));
  });
  const handleSave = async () => {
    const currentSlot = activeSlot.value;
    if (!_params.agentId || !currentSlot || builtin.value) {
      return;
    }
    const content = drafts.value[currentSlot.slotKey] ?? "";
    setSaving(true);
    try {
      await saveAgentPrompt(_params.agentId, currentSlot.slotKey, content);
      // 只回填当前槽位，整页重载会把其他槽位的草稿冲掉
      setSlots(prev => prev.map(slot => slot.slotKey === currentSlot.slotKey ? {
        ...slot,
        content
      } : slot));
      toast.success(`「${currentSlot.displayName}」已保存`);
    } catch (error) {
      toast.error(getErrorMessage(error, "保存失败"));
    } finally {
      setSaving(false);
    }
  };
  const handleCopyDefault = async () => {
    const currentSlot = activeSlot.value;
    if (!currentSlot) {
      return;
    }
    try {
      const content = await getDefaultPrompt(currentSlot.slotKey);
      if (!content) {
        toast.error(`「${defaultName.value}」没有配置这条，无可填入的内容`);
        return;
      }
      setDrafts(prev => ({
        ...prev,
        [currentSlot.slotKey]: content
      }));
      toast.success(`已填入「${defaultName.value}」的内容，确认后点击保存`);
    } catch (error) {
      toast.error(getErrorMessage(error, "读取默认内容失败"));
    }
  };
  const handleRevert = () => {
    const currentSlot = activeSlot.value;
    if (!currentSlot) {
      return;
    }
    setDrafts(prev => ({
      ...prev,
      [currentSlot.slotKey]: currentSlot.content || ""
    }));
  };
  const stats = computed(() => {
    const chars = draft.value.length;
    const lines = draft.value ? draft.value.split("\n").length : 0;
    return `${chars.toLocaleString("zh-CN")} 字 · ${lines} 行`;
  });
  watchEffectWithCleanup(() => {
    void load();
  }, () => [load]);
  watchEffectWithCleanup(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (dirty.value && !saving.value) {
          void handleSave();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, () => [dirty.value, saving.value, handleSave]);
  return () => {
    const currentSlot = activeSlot.value;
    return <div class="agent-prompt-page">
      <div class="admin-page-header agent-prompt-page__header">
        <div class="min-w-0">
          <h1 class="admin-page-title truncate">{agentName.value || "提示词配置"}</h1>
          <p class="admin-page-subtitle truncate">
            <AgentModeLabel mode={mode.value} />
            {builtin.value ? "这里是所有智能体的默认内容，不可编辑；如需调整请复制一份新建" : `清空即恢复为「${defaultName.value}」的内容，⌘/Ctrl + S 保存当前这条`}
          </p>
        </div>
        <div class="admin-page-actions">
          <Button variant="outline" onClick={() => navigate("/admin/agents")} v-slots={{
            default: () => [<ArrowLeft class="mr-2 h-4 w-4" />, "\u8FD4\u56DE\u5217\u8868"]
          }} />
        </div>
      </div>

      <div class="agent-prompt-layout">
        <aside class="agent-prompt-rail">
          {grouped.value.map(({
            group,
            slots: groupSlots
          }) => <div key={group} class="agent-prompt-rail__group">
              <div class="agent-prompt-rail__group-title" title={GROUP_HINT[group]}>
                {groupSlots[0].groupName}
              </div>
              {groupSlots.map(slot => {
              const covered = Boolean((drafts.value[slot.slotKey] ?? slot.content ?? "").trim());
              return <button key={slot.slotKey} type="button" onClick={() => setActiveKey(slot.slotKey)} class={cn("agent-prompt-rail__item", slot.slotKey === activeKey.value && "agent-prompt-rail__item--active")}>
                    <span class={cn("agent-prompt-dot", slot.effective ? "agent-prompt-dot--on" : "agent-prompt-dot--off")} title={slot.effective ? "当前架构下生效" : slot.inactiveReason || "当前架构下不生效"} />
                    <span class="flex-1 truncate">{slot.displayName}</span>
                    {isDirty(slot) ? <span class="agent-prompt-rail__flag" title="有未保存的改动">
                        未保存
                      </span> : covered ? null : <span class="agent-prompt-rail__fallback" title={`未自定义，沿用「${defaultName.value}」`}>
                        默认
                      </span>}
                  </button>;
            })}
            </div>)}

          <div class="agent-prompt-rail__legend">
            <span>
              <span class="agent-prompt-dot agent-prompt-dot--on" />
              当前架构下生效
            </span>
            <span>
              <span class="agent-prompt-dot agent-prompt-dot--off" />
              当前架构下不生效
            </span>
          </div>
        </aside>

        <section class="agent-prompt-pane">
          {currentSlot ? <>
              <header class="agent-prompt-pane__header">
                <div class="flex min-w-0 flex-wrap items-center gap-2">
                  <h2 class="text-sm font-semibold text-slate-900">{currentSlot.displayName}</h2>
                  {currentSlot.effective ? <Badge className="text-[11px] font-normal" v-slots={{
                  default: () => ["\u5F53\u524D\u751F\u6548"]
                }} /> : <Badge variant="secondary" className="text-[11px] font-normal" v-slots={{
                  default: () => ["\u5F53\u524D\u4E0D\u751F\u6548", currentSlot.inactiveReason ? `·${currentSlot.inactiveReason}` : ""]
                }} />}
                  {draft.value.trim() ? null : <Badge variant="outline" className="text-[11px] font-normal" v-slots={{
                  default: () => ["\u6CBF\u7528", defaultName.value]
                }} />}
                  {builtin.value ? <span class="inline-flex items-center gap-1 text-xs text-slate-400">
                      <Lock class="h-3 w-3" />
                      只读
                    </span> : null}
                </div>
                <div class="flex shrink-0 items-center gap-2">
                  <Button variant="outline" size="sm" disabled={builtin.value} onClick={() => void handleCopyDefault()} v-slots={{
                  default: () => [<Copy class="mr-1.5 h-3.5 w-3.5" />, "\u586B\u5165\u9ED8\u8BA4\u5185\u5BB9"]
                }} />
                  <Button variant="outline" size="sm" disabled={builtin.value || !dirty.value} onClick={handleRevert} v-slots={{
                  default: () => [<RotateCcw class="mr-1.5 h-3.5 w-3.5" />, "\u64A4\u9500\u6539\u52A8"]
                }} />
                  <Button size="sm" className="admin-primary-gradient" disabled={builtin.value || !dirty.value || saving.value} onClick={() => void handleSave()} v-slots={{
                  default: () => [<Save class="mr-1.5 h-3.5 w-3.5" />, saving.value ? "保存中…" : "保存"]
                }} />
                </div>
              </header>

              {currentSlot.editorHint ? <div class="agent-prompt-pane__hint">
                  <Info class="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>{currentSlot.editorHint}</span>
                </div> : null}

              {currentSlot.requiredPlaceholders.length > 0 ? <div class="agent-prompt-pane__placeholders">
                  <span class="text-slate-400">必需占位符</span>
                  {currentSlot.requiredPlaceholders.map(placeholder => <code key={placeholder} class={cn("agent-prompt-placeholder", missingPlaceholders.value.includes(placeholder) && "agent-prompt-placeholder--missing")}>
                      {placeholder}
                    </code>)}
                  {missingPlaceholders.value.length > 0 ? <span class="text-rose-500">缺失的占位符会导致保存被拒绝</span> : null}
                </div> : null}

              <Textarea value={draft.value} readOnly={builtin.value} spellCheck={false} onInput={event => setDrafts(prev => ({
              ...prev,
              [currentSlot.slotKey]: (event.target as HTMLInputElement).value
            }))} placeholder={builtin.value ? "内置智能体不可编辑" : `留空则沿用「${defaultName.value}」的这条内容`} className="agent-prompt-textarea flex-1 resize-none rounded-none border-0 bg-transparent font-mono text-xs leading-relaxed shadow-none focus-visible:ring-0" />

              <footer class="agent-prompt-pane__footer">
                <span>{stats.value}</span>
                <span class={cn(dirty.value ? "text-amber-600" : "text-slate-400")}>
                  {dirty.value ? "有未保存的改动" : "已与服务端一致"}
                </span>
              </footer>
            </> : <div class="flex flex-1 items-center justify-center text-sm text-slate-400">
              {loading.value ? "加载中…" : "暂无可配置的提示词"}
            </div>}
        </section>
      </div>
    </div>;
  };
}, {
  name: "AgentPromptPage",
  inheritAttrs: false,
  props: []
});
