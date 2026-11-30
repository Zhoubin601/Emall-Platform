import { refSetter } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { Brain, ChevronDown } from "lucide-vue-next";
import FeedbackButtons from "@/components/chat/FeedbackButtons.vue";
import { MarkdownRenderer } from "@/components/chat/MarkdownRenderer";
import { RecommendedQuestions } from "@/components/chat/RecommendedQuestions";
import RecommendedQuestionsButton from "@/components/chat/RecommendedQuestionsButton.vue";
import { SourcesButton } from "@/components/chat/SourcesButton";
import ThinkingIndicator from "@/components/chat/ThinkingIndicator.vue";
import { cn } from "@/lib/utils";
import type { Message } from "@/types";
interface MessageItemProps {
  message: Message;
}
export const MessageItem = defineComponent((componentProps: MessageItemProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const isUser = computed(() => componentProps.message.role === "user");
  const showFeedback = computed(() => componentProps.message.role === "assistant" && componentProps.message.status !== "streaming" && componentProps.message.id && !componentProps.message.id.startsWith("assistant-"));
  const isThinking = computed(() => Boolean(componentProps.message.isThinking));
  const hasSources = computed(() => componentProps.message.role === "assistant" && componentProps.message.status !== "streaming" && (componentProps.message.sources?.length ?? 0) > 0);
  // 推荐追问：完成态且已落库的助手消息（真实 messageId）方可触发 与反馈按钮判据一致
  const canRecommend = computed(() => componentProps.message.role === "assistant" && componentProps.message.status !== "streaming" && Boolean(componentProps.message.id) && (componentProps.message.messageStatus ?? "NORMAL") === "NORMAL" && !componentProps.message.id.startsWith("assistant-"));
  const thinkingExpanded = shallowRef(false),
    setThinkingExpanded = refSetter(thinkingExpanded);
  const hasThinking = computed(() => Boolean(componentProps.message.thinking && componentProps.message.thinking.trim().length > 0));
  const hasContent = computed(() => componentProps.message.content.trim().length > 0);
  const isWaiting = computed(() => componentProps.message.status === "streaming" && !isThinking.value && !hasContent.value);
  return () => {
    if (isUser.value) {
      return <div class="flex">
        <div class="user-message">
          <p class="whitespace-pre-wrap break-words">{componentProps.message.content}</p>
        </div>
      </div>;
    }
    const thinkingDuration = computed(() => componentProps.message.thinkingDuration ? `${componentProps.message.thinkingDuration}秒` : "");
    return <div class="group flex">
      <div class="min-w-0 flex-1 space-y-4">
        {isThinking.value ? <ThinkingIndicator content={componentProps.message.thinking} duration={componentProps.message.thinkingDuration} /> : null}
        {!isThinking.value && hasThinking.value ? <div class="overflow-hidden rounded-lg border border-[#BFDBFE] bg-[#DBEAFE]">
            <button type="button" onClick={() => setThinkingExpanded(prev => !prev)} class="flex w-full items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-[#BFDBFE]/30">
              <div class="flex flex-1 items-center gap-2">
                <div class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#BFDBFE]">
                  <Brain class="h-4 w-4 text-[#2563EB]" />
                </div>
                <span class="text-sm font-medium text-[#2563EB]">深度思考</span>
                {thinkingDuration.value ? <span class="rounded-full bg-[#BFDBFE] px-2 py-0.5 text-xs text-[#2563EB]">
                    {thinkingDuration.value}
                  </span> : null}
              </div>
              <ChevronDown class={cn("h-4 w-4 text-[#3B82F6] transition-transform", thinkingExpanded.value && "rotate-180")} />
            </button>
            {thinkingExpanded.value ? <div class="border-t border-[#BFDBFE] px-4 pb-4">
                <div class="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#1E40AF]">
                  {componentProps.message.thinking}
                </div>
              </div> : null}
          </div> : null}
        <div class="space-y-2">
          {isWaiting.value ? <div class="ai-wait" aria-label="思考中">
              <span class="ai-wait-dots" aria-hidden="true">
                <span class="ai-wait-dot" />
                <span class="ai-wait-dot" />
                <span class="ai-wait-dot" />
              </span>
            </div> : null}
          {hasContent.value ? <MarkdownRenderer content={componentProps.message.content} messageId={componentProps.message.id} sources={componentProps.message.sources} /> : null}
          {componentProps.message.status === "error" ? <p class="text-xs text-rose-500">生成已中断。</p> : null}
          {showFeedback.value || hasSources.value || canRecommend.value ? <div class="flex items-center gap-2">
              {showFeedback.value ? <FeedbackButtons messageId={componentProps.message.id} feedback={componentProps.message.feedback ?? null} content={componentProps.message.content} alwaysVisible /> : null}
              {hasSources.value ? <SourcesButton messageId={componentProps.message.id} sources={componentProps.message.sources!} /> : null}
              {canRecommend.value ? <RecommendedQuestionsButton message={componentProps.message} /> : null}
            </div> : null}
          {canRecommend.value ? <RecommendedQuestions message={componentProps.message} /> : null}
        </div>
      </div>
    </div>;
  };
}, {
  name: "MessageItem",
  inheritAttrs: false,
  props: ["message"]
});
