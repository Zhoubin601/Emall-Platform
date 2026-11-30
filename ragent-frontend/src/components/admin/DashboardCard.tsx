import type { VNodeChild } from "vue";
import { defineComponent } from "vue";
import { ArrowRight, Info } from "lucide-vue-next";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * 概览页唯一的卡片外壳。描边负责收边界，投影只压到 1px——
 * 页底 #F7F8FA 与卡面只差一档明度，卡片一"浮"起来，八张卡就成了八块浮块。
 */
export const DashCard = defineComponent((componentProps: {
  children?: VNodeChild;
  className?: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <section class={cn("min-w-0 rounded-[14px] border border-[#EAECF0] bg-white p-5", "shadow-[0_1px_2px_rgba(16,24,40,0.025)] transition-colors hover:border-[#D9DDE7]", componentProps.className)}>
        {componentSlots.default?.()}
      </section>;
  };
}, {
  name: "DashCard",
  inheritAttrs: false,
  props: ["className"]
});

/**
 * 标题旁的口径指针。口径不进正文：一屏并存五段小字谁也不会读，
 * 而删掉它们等于让读者按字面意思猜数字的定义。正文一字不改地收进这里。
 */
export const Hint = defineComponent((componentProps: {
  children?: VNodeChild;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <TooltipProvider delayDuration={0} v-slots={{
      default: () => [<Tooltip v-slots={{
        default: () => [<TooltipTrigger asChild v-slots={{
          default: () => [<button type="button" aria-label="口径说明" class="inline-flex shrink-0 text-[#B0B8C4] transition-colors hover:text-[#667085] focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6EF7]">
              <Info class="h-3.5 w-3.5" aria-hidden="true" />
            </button>]
        }} />, <TooltipContent side="top" className="max-w-[300px]" v-slots={{
          default: () => [<p class="text-xs font-normal leading-relaxed">{componentSlots.default?.()}</p>]
        }} />]
      }} />]
    }} />;
  };
}, {
  name: "Hint",
  inheritAttrs: false,
  props: []
});

/**
 * 卡头右上的详情入口。它开的是本卡的弹框而不是跳页，所以是按钮不是链接；
 * 一张卡只开一道门——表格底下再放一个同去处的入口，读者会以为那是另一个地方。
 */
export const DetailButton = defineComponent((componentProps: {
  onClick: () => void;
  label?: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <button type="button" onClick={componentProps.onClick} class={cn("inline-flex shrink-0 items-center gap-1 rounded text-xs font-medium", "text-[#4F6EF7] transition-colors hover:text-[#405FE8]", "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6EF7]")}>
        {componentProps.label === undefined ? "查看详情" : componentProps.label}
        <ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
      </button>;
  };
}, {
  name: "DetailButton",
  inheritAttrs: false,
  props: ["onClick", "label"]
});

/** 卡头：标题 + 口径 ⓘ 在左，右侧留给分段器或链接。 */
export const CardHead = defineComponent((componentProps: {
  title: string;
  hint?: VNodeChild;
  action?: VNodeChild;
  className?: string;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5", componentProps.className)}>
        <h3 class="flex items-center gap-1.5 text-base font-semibold leading-6 text-[#101828]">
          {componentProps.title}
          {componentProps.hint && <Hint v-slots={{
          default: () => [componentProps.hint]
        }} />}
        </h3>
        {componentProps.action}
      </div>;
  };
}, {
  name: "CardHead",
  inheritAttrs: false,
  props: ["title", "hint", "action", "className"]
});
