import type { LucideIcon } from "lucide-vue-next";
import { refSetter, mountEffect, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { ArrowUpRight, BookOpen, Bot, Brain, Check, Lightbulb, Send, Square } from "lucide-vue-next";
import { cn } from "@/lib/utils";
import { listSampleQuestions } from "@/services/sampleQuestionService";
import { useChatStore } from "@/stores/chatStore";
type PromptPreset = {
  id?: string;
  title: string;
  description: string;
  prompt: string;
  icon: LucideIcon;
};
const PRESET_ICONS = [BookOpen, Check, Lightbulb];
const DEFAULT_PRESETS: PromptPreset[] = [{
  title: "内容总结",
  description: "提炼 3-5 条关键信息与行动点",
  prompt: "请帮我总结以下内容，并列出3-5条要点：",
  icon: BookOpen
}, {
  title: "任务拆解",
  description: "把目标拆成可执行步骤与优先级",
  prompt: "请把下面需求拆解为步骤，并给出优先级和里程碑：",
  icon: Check
}, {
  title: "灵感扩展",
  description: "给出多个方案并比较优缺点",
  prompt: "围绕以下主题给出5-8个方案，并注明优缺点：",
  icon: Lightbulb
}];
export const WelcomeScreen = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const value = shallowRef(""),
    setValue = refSetter(value);
  const isFocused = shallowRef(false),
    setIsFocused = refSetter(isFocused);
  const promptPresets = shallowRef<PromptPreset[]>(DEFAULT_PRESETS),
    setPromptPresets = refSetter(promptPresets);
  const isComposingRef = shallowRef(false);
  const textareaRef = shallowRef<HTMLTextAreaElement | null>(null);
  const _store = useChatStore();
  const focusInput = () => {
    const el = textareaRef.value;
    if (!el) return;
    el.focus({
      preventScroll: true
    });
  };
  const adjustHeight = () => {
    const el = textareaRef.value;
    if (!el) return;
    el.style.height = "auto";
    const next = Math.min(el.scrollHeight, 160);
    el.style.height = `${next}px`;
  };
  const applyPreset = (prompt: string) => {
    if (_store.isStreaming) return;
    setValue(prompt);
    focusInput();
  };
  const handleSubmit = async () => {
    if (_store.isStreaming) {
      _store.cancelGeneration();
      focusInput();
      return;
    }
    if (!value.value.trim()) return;
    const next = value.value;
    setValue("");
    focusInput();
    await _store.sendMessage(next);
    focusInput();
  };
  const hasContent = computed(() => value.value.trim().length > 0);
  watchEffectWithCleanup(() => {
    adjustHeight();
  }, () => [value.value, adjustHeight]);
  mountEffect(() => {
    let active = true;
    const loadPresets = async () => {
      const data = await listSampleQuestions().catch(() => null);
      if (!active || !data || data.length === 0) {
        return;
      }
      const mapped = data.filter(item => item.question && item.question.trim()).slice(0, 3).map((item, index) => {
        const question = item.question.trim();
        const title = item.title?.trim() || (question.length > 12 ? `${question.slice(0, 12)}...` : question) || `推荐问法 ${index + 1}`;
        const description = item.description?.trim() || "直接点选即可开始对话";
        return {
          id: item.id,
          title,
          description,
          prompt: question,
          icon: PRESET_ICONS[index % PRESET_ICONS.length]
        };
      });
      if (mapped.length > 0) {
        setPromptPresets(mapped);
      }
    };
    loadPresets();
    return () => {
      active = false;
    };
  });
  return () => {
    return <div class="relative flex min-h-full items-center justify-center overflow-hidden px-4 py-16 sm:px-6">
      <div aria-hidden="true" class="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#F8FAFC] via-white to-[#EFF6FF]" />
      <div aria-hidden="true" class="pointer-events-none absolute inset-0 bg-grid-pattern opacity-40 [background-size:40px_40px]" />
      <div aria-hidden="true" class="pointer-events-none absolute -top-32 right-[-40px] h-72 w-72 rounded-full bg-gradient-radial from-[#BFDBFE]/60 via-transparent to-transparent blur-3xl animate-float" />
      <div aria-hidden="true" class="pointer-events-none absolute -bottom-36 left-[-80px] h-80 w-80 rounded-full bg-gradient-radial from-[#FDE68A]/40 via-transparent to-transparent blur-3xl animate-float" />

      <div class="relative w-full max-w-[860px]">
        <div class="text-center opacity-0 animate-fade-up" style={{
          animationFillMode: "both"
        }}>
          <span class="inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/70 px-3 py-1 text-xs font-medium text-[#2563EB] shadow-sm">
            <Bot class="h-3.5 w-3.5" />
            RAG 智能问答
          </span>
          <h1 class="mt-4 font-display text-4xl leading-tight tracking-tight text-[#111827] sm:text-5xl md:text-6xl">
            把问题变成
            <span class="text-gradient">清晰答案</span>
          </h1>
          <p class="mt-4 text-base text-[#4B5563] sm:text-lg">
            结构化提问、知识检索与深度思考，一次对话给出可执行方案
          </p>
        </div>

        <div class="mt-10 opacity-0 animate-fade-up" style={{
          animationDelay: "80ms",
          animationFillMode: "both"
        }}>
          <div class={cn("relative flex flex-col rounded-3xl border border-white/70 bg-white/80 px-5 pt-4 pb-3 shadow-soft backdrop-blur-xl transition-all duration-200", isFocused.value ? "border-[#BFDBFE] shadow-glow" : "hover:border-[#D4D4D4]")}>
            <div class="relative">
              <textarea ref={textareaRef} value={value.value} onInput={event => setValue((event.target as HTMLInputElement).value)} placeholder={_store.deepThinkingEnabled ? "输入需要深度分析的问题..." : "输入你的问题..."} class="max-h-40 min-h-[52px] w-full resize-none border-0 bg-transparent px-2 pt-2 pb-2 text-[15px] text-[#1F2937] placeholder:text-[#9CA3AF] focus:outline-none sm:text-base" rows={1} onFocus={() => setIsFocused(true)} onBlur={() => setIsFocused(false)} onCompositionstart={() => {
                isComposingRef.value = true;
              }} onCompositionend={() => {
                isComposingRef.value = false;
              }} onKeydown={event => {
                if (event.key === "Enter" && !event.shiftKey) {
                  const nativeEvent = event as KeyboardEvent;
                  if (nativeEvent.isComposing || isComposingRef.value || nativeEvent.keyCode === 229) {
                    return;
                  }
                  event.preventDefault();
                  handleSubmit();
                }
              }} aria-label="发送消息" />
              <div class="pointer-events-none absolute bottom-0 left-0 right-0 h-[10px] bg-gradient-to-b from-white/0 via-white/40 to-white/90" />
            </div>
            <div class="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => _store.setDeepThinkingEnabled(!_store.deepThinkingEnabled)} disabled={_store.isStreaming} aria-pressed={_store.deepThinkingEnabled} class={cn("rounded-full border px-3 py-1.5 text-xs font-medium transition-all", _store.deepThinkingEnabled ? "border-[#BFDBFE] bg-[#DBEAFE] text-[#2563EB]" : "border-transparent bg-[#F5F5F5] text-[#6B7280] hover:bg-[#EEEEEE]", _store.isStreaming && "cursor-not-allowed opacity-60")}>
                <span class="inline-flex items-center gap-2">
                  <Brain class={cn("h-3.5 w-3.5", _store.deepThinkingEnabled && "text-[#3B82F6]")} />
                  深度思考
                  {_store.deepThinkingEnabled ? <span class="h-2 w-2 rounded-full bg-[#3B82F6] animate-pulse" /> : null}
                </span>
              </button>
              <button type="button" onClick={handleSubmit} disabled={!hasContent.value && !_store.isStreaming} aria-label={_store.isStreaming ? "停止生成" : "发送消息"} class={cn("ml-auto inline-flex items-center justify-center rounded-full p-2.5 transition-all duration-200", _store.isStreaming ? "bg-[#FEE2E2] text-[#EF4444] hover:bg-[#FECACA]" : hasContent.value ? "bg-[#3B82F6] text-white hover:bg-[#2563EB]" : "cursor-not-allowed bg-[#F5F5F5] text-[#CCCCCC]")}>
                {_store.isStreaming ? <Square class="h-4 w-4" /> : <Send class="h-4 w-4" />}
              </button>
            </div>
          </div>
          {_store.deepThinkingEnabled ? <p class="mt-3 text-xs text-[#2563EB]">
              <span class="inline-flex items-center gap-1.5">
                <Lightbulb class="h-3.5 w-3.5" />
                深度思考模式已开启，AI将进行更深入的分析推理
              </span>
            </p> : null}
          <p class="mt-3 text-center text-xs text-[#94A3B8]">
            <kbd class="rounded bg-white/80 px-1.5 py-0.5 text-[#6B7280] shadow-sm">
              Enter
            </kbd>{" "}
            发送
            <span class="px-1.5">·</span>
            <kbd class="rounded bg-white/80 px-1.5 py-0.5 text-[#6B7280] shadow-sm">
              Shift + Enter
            </kbd>{" "}
            换行
            {_store.isStreaming ? <span class="ml-2 animate-pulse-soft">生成中...</span> : null}
          </p>
        </div>

        <div class="mt-10 opacity-0 animate-fade-up" style={{
          animationDelay: "160ms",
          animationFillMode: "both"
        }}>
          <div class="flex items-center justify-center gap-2 text-xs uppercase tracking-[0.24em] text-[#94A3B8]">
            <span class="h-px w-8 bg-[#E5E7EB]" />
            试试这些开场
            <span class="h-px w-8 bg-[#E5E7EB]" />
          </div>
          <div class="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {promptPresets.value.map(preset => {
              const Icon = preset.icon;
              return <button key={preset.id ?? preset.title} type="button" onClick={() => applyPreset(preset.prompt)} disabled={_store.isStreaming} class={cn("group rounded-2xl border border-white/70 bg-white/70 p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#BFDBFE] hover:shadow-md", _store.isStreaming && "cursor-not-allowed opacity-60")}>
                  <div class="flex items-center gap-3">
                    <span class="flex h-10 w-10 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
                      <Icon class="h-4 w-4" />
                    </span>
                    <div>
                      <p class="text-sm font-semibold text-[#1F2937]">{preset.title}</p>
                      <p class="text-xs text-[#6B7280]">{preset.description}</p>
                    </div>
                  </div>
                  <div class="mt-3 flex items-center gap-2 text-xs text-[#94A3B8]">
                    <span class="min-w-0 flex-1 truncate">推荐问法：{preset.prompt}</span>
                    <ArrowUpRight class="h-3.5 w-3.5 text-[#CBD5F5] transition-colors group-hover:text-[#3B82F6]" />
                  </div>
                </button>;
            })}
          </div>
        </div>
      </div>
    </div>;
  };
}, {
  name: "WelcomeScreen",
  inheritAttrs: false,
  props: []
});
