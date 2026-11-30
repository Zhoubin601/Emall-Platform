import { defineComponent, computed } from "vue";
import { ArrowUpRight, RotateCw, Sparkles } from "lucide-vue-next";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/stores/chatStore";
import type { Message } from "@/types";
interface RecommendedQuestionsProps {
  message: Message;
}

/**
 * 追问推荐面板：内联渲染于助手消息操作行下方
 * 展开态由 message.recommendedOpen 驱动 数据/加载态挂在消息上 天然按消息隔离
 */
export const RecommendedQuestions = defineComponent((componentProps: RecommendedQuestionsProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const sendMessage = computed(() => (state => state.sendMessage)(useChatStore()));
  const isStreaming = computed(() => (state => state.isStreaming)(useChatStore()));
  const loadRecommended = computed(() => (state => state.loadRecommended)(useChatStore()));
  const open = computed(() => Boolean(componentProps.message.recommendedOpen));
  const state = computed(() => componentProps.message.recommendedState);
  const questions = computed(() => componentProps.message.recommended ?? []);
  return () => {
    if (!open.value) {
      return null;
    }

    // 面板内联展开于消息内，不主动滚动：虚拟列表（react-virtuoso）里调用原生 scrollIntoView 会打乱其滚动记账、
    // 导致条目错位与空白区域，展开后若超出视口由用户自行下滑
    return <div class="animate-fade-up overflow-hidden rounded-2xl border border-[#EFEFEF] bg-[#FAFAFA] p-1.5">
      <div class="flex items-center gap-1.5 px-2.5 pt-1.5 pb-1">
        <Sparkles class="h-3.5 w-3.5 text-[#3B82F6]" />
        <span class="text-xs font-medium text-[#666666]">猜你想问</span>
      </div>

      {state.value === "loading" ? <ul class="space-y-0.5" aria-label="推荐问题加载中">
          {[68, 52, 60].map((width, idx) => <li key={idx} class="px-3 py-2.5">
              <div class="h-3.5 rounded-full bg-[#ECECEC] animate-pulse" style={{
            width: `${width}%`
          }} />
            </li>)}
        </ul> : null}

      {state.value === "error" ? <div class="flex items-center justify-between gap-3 px-3 py-2.5">
          <span class="text-sm text-[#999999]">推荐问题加载失败</span>
          <button type="button" onClick={() => loadRecommended.value(componentProps.message.id)} class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#2563EB] transition-colors hover:bg-[#EAF1FF]">
            <RotateCw class="h-3 w-3" />
            重试
          </button>
        </div> : null}

      {state.value === "ready" && questions.value.length === 0 ? <div class="px-3 py-2.5 text-sm text-[#999999]">暂无推荐问题</div> : null}

      {state.value === "ready" && questions.value.length > 0 ? <ul class="space-y-0.5">
          {questions.value.map((question, idx) => <li key={`${idx}-${question}`} class="animate-fade-up [animation-fill-mode:both]" style={{
          animationDelay: `${idx * 45}ms`
        }}>
              <button type="button" disabled={isStreaming.value} onClick={() => {
            if (isStreaming.value) return;
            // 发起提问 sendMessage 内部会收起所有历史推荐面板
            void sendMessage.value(question);
          }} title={question} class={cn("group/rq flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all", isStreaming.value ? "cursor-not-allowed opacity-50" : "hover:bg-white hover:shadow-[0_2px_10px_rgba(0,0,0,0.05)]")}>
                <span class="flex-1 text-sm leading-relaxed text-[#4A4A4A] transition-colors group-hover/rq:text-[#1A1A1A]">
                  {question}
                </span>
                <ArrowUpRight class="h-4 w-4 shrink-0 -translate-x-1 text-[#C4C4C4] opacity-0 transition-all group-hover/rq:translate-x-0 group-hover/rq:text-[#3B82F6] group-hover/rq:opacity-100" aria-hidden="true" />
              </button>
            </li>)}
        </ul> : null}
    </div>;
  };
}, {
  name: "RecommendedQuestions",
  inheritAttrs: false,
  props: ["message"]
});
