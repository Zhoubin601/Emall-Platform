import { defineComponent, computed } from "vue";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { formatRelativeTime, formatTooltipTime } from "@/utils/time";
import { cn } from "@/lib/utils";
interface RelativeTimeProps {
  value?: string | null;
  updatedBy?: string | null;
  /** 覆盖默认字号，供嵌进胶囊等更小的容器 */
  className?: string;
}
export const RelativeTime = defineComponent((componentProps: RelativeTimeProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    if (!componentProps.value) return <span class="text-muted-foreground/35">-</span>;
    const display = computed(() => componentProps.updatedBy ? `${componentProps.updatedBy} · ${formatRelativeTime(componentProps.value)}` : formatRelativeTime(componentProps.value));
    return <TooltipProvider delayDuration={300} v-slots={{
      default: () => [<Tooltip v-slots={{
        default: () => [<TooltipTrigger asChild v-slots={{
          default: () => [<span class={cn("cursor-default truncate text-sm tabular-nums", componentProps.className)}>
            {display.value}
          </span>]
        }} />, <TooltipContent v-slots={{
          default: () => [<p>{formatTooltipTime(componentProps.value)}</p>]
        }} />]
      }} />]
    }} />;
  };
}, {
  name: "RelativeTime",
  inheritAttrs: false,
  props: ["value", "updatedBy", "className"]
});
