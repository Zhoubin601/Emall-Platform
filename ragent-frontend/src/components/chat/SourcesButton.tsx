import { defineComponent, computed } from "vue";
import { SourceIcon } from "@/components/chat/SourceIcon";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/stores/chatStore";
import type { SourceRef } from "@/types";
interface SourcesButtonProps {
  messageId: string;
  sources: SourceRef[];
}
export const SourcesButton = defineComponent((componentProps: SourcesButtonProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const openedSourceMessageId = computed(() => (state => state.openedSourceMessageId)(useChatStore()));
  const toggleSourcesPanel = computed(() => (state => state.toggleSourcesPanel)(useChatStore()));
  return () => {
    if (!componentProps.sources || componentProps.sources.length === 0) {
      return null;
    }
    const active = computed(() => openedSourceMessageId.value === componentProps.messageId);
    const preview = computed(() => componentProps.sources.slice(0, 3));
    return <button type="button" onClick={() => toggleSourcesPanel.value(componentProps.messageId)} class={cn("inline-flex items-center gap-1.5 rounded-full py-1 pl-1.5 pr-2.5 text-xs transition-colors", active.value ? "bg-[#F0F0F1] text-[#1A1A1A]" : "text-[#666666] hover:bg-[#F0F0F1] hover:text-[#1A1A1A]")}>
      <span class="flex items-center">
        {preview.value.map((source, idx) => <span key={`${source.docId}-${idx}`} class={cn("flex h-5 w-5 items-center justify-center rounded-md bg-white ring-1 ring-[#EAEAEA]", idx > 0 && "-ml-1.5")}>
            <SourceIcon source={source} className="h-3 w-3" />
          </span>)}
      </span>
      {componentProps.sources.length} 篇来源
    </button>;
  };
}, {
  name: "SourcesButton",
  inheritAttrs: false,
  props: ["messageId", "sources"]
});
