import { defineComponent, computed } from "vue";
import { ArrowUpRight } from "lucide-vue-next";
import { SourceIcon } from "@/components/chat/SourceIcon";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { displayExcerpt, displayName, openSource, sourceSite } from "@/lib/source";
import { useChatStore } from "@/stores/chatStore";
import type { SourceRef } from "@/types";
interface SourceCitationProps {
  index: number;
  messageId?: string;
  source?: SourceRef;
}

/**
 * 回答正文中的文档引用角标
 * <p>
 * 角标本身点击展开右侧来源面板；悬浮卡按「站点行 → 标题 → 摘要」自上而下收敛信息，
 * 整卡点击直达原文（外链新窗口 / 本地文件预览页），右上角箭头是该行为的提示
 */
export const SourceCitation = defineComponent((componentProps: SourceCitationProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const openSourcesPanel = computed(() => (state => state.openSourcesPanel)(useChatStore()));
  const interactive = computed(() => Boolean(componentProps.source && componentProps.messageId));
  const trigger = computed(() => <button type="button" data-source-citation="" disabled={!interactive.value} onClick={() => {
    if (componentProps.messageId && componentProps.source) {
      openSourcesPanel.value(componentProps.messageId);
    }
  }} aria-label={componentProps.source ? `查看来源 ${componentProps.index}：${componentProps.source.docName || "未命名文档"}` : `来源 ${componentProps.index}`} class={cn(
  // align-middle 让胶囊中线咬住正文（flex 容器默认拿盒子底边当基线 会整体悬高）
  // 再抬 2px 补上西文 x-height 中线与汉字中线的差
  "relative -top-[2px] ml-[1px] mr-[1px] inline-flex h-[17px] min-w-[17px] items-center justify-center align-middle", "rounded-full bg-[#F0F0F1] px-[5px] font-sans text-[10px] font-medium leading-none text-[#8A8F94]", "outline-none transition-colors duration-150 dark:bg-[#2A2A2C] dark:text-[#A1A1AA]", interactive.value && "cursor-pointer hover:bg-[#E4E4E6] hover:text-[#52525B] focus-visible:ring-2 focus-visible:ring-[#D4D4D8] focus-visible:ring-offset-1 dark:hover:bg-[#3F3F46] dark:hover:text-[#E4E4E7]", !interactive.value && "cursor-default")}>
      {componentProps.index}
    </button>);
  return () => {
    const source = componentProps.source;
    if (!source) {
      return trigger.value;
    }
    const _derived = computed(() => displayName(source));
    const excerpt = computed(() => displayExcerpt(source.excerpt));
    return <TooltipProvider delayDuration={180} v-slots={{
      default: () => [<Tooltip v-slots={{
        default: () => [<TooltipTrigger asChild v-slots={{
          default: () => [trigger.value]
        }} />, <TooltipContent side="top" align="start" sideOffset={8} className={cn("w-[360px] max-w-[calc(100vw-32px)] rounded-2xl border border-[#EDEDEE] bg-white p-0", "text-[#1A1A1A] shadow-[0_16px_48px_-12px_rgba(0,0,0,0.18)]", "dark:border-[#3A3A3E] dark:bg-[#1F1F21] dark:text-[#F4F4F5]")} v-slots={{
          default: () => [<div role="link" title={source.docName || "查看来源"} onClick={() => openSource(source)} class={cn("group cursor-pointer rounded-2xl p-4 transition-colors", "hover:bg-[#FAFAFA] dark:hover:bg-[#26262A]")}>
            <div class="flex items-center gap-2">
              <SourceIcon source={source} className="h-4 w-4 shrink-0" />
              <span class="min-w-0 flex-1 truncate text-[12px] text-[#8A8F94] dark:text-[#A1A1AA]">
                {sourceSite(source)}
              </span>
              <span class="flex h-[17px] min-w-[17px] shrink-0 items-center justify-center rounded-full bg-[#F2F2F3] px-1 text-[10px] font-medium text-[#8A8F94] dark:bg-[#3F3F46] dark:text-[#D4D4D8]">
                {componentProps.index}
              </span>
              <ArrowUpRight class="h-3.5 w-3.5 shrink-0 text-[#C6C6CA] transition-colors group-hover:text-[#8A8F94] dark:text-[#5C5C63] dark:group-hover:text-[#A1A1AA]" />
            </div>

            <p class="mt-2.5 line-clamp-2 text-[13.5px] font-semibold leading-[1.5]">
              {_derived.value.title}
            </p>
            {_derived.value.detail ? <p class="mt-1 truncate text-[11px] text-[#A8ADB3] dark:text-[#8F8F98]">
                {_derived.value.detail}
              </p> : null}

            {excerpt.value ? <p class="mt-3 line-clamp-4 border-t border-[#F1F1F2] pt-3 text-[12.5px] leading-[1.75] text-[#73777D] dark:border-[#3A3A3E] dark:text-[#C4C4CB]">
                {excerpt.value}
              </p> : null}
          </div>]
        }} />]
      }} />]
    }} />;
  };
}, {
  name: "SourceCitation",
  inheritAttrs: false,
  props: ["index", "messageId", "source"]
});
