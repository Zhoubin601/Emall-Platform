import { resolveElement } from "@/composables/component";
import { defineComponent, shallowRef } from "vue";
import * as TooltipPrimitive from "@/components/ui/primitives/tooltip";
import { cn } from "@/lib/utils";
const TooltipProvider = TooltipPrimitive.Provider;
const Tooltip = TooltipPrimitive.Root;
const TooltipTrigger = TooltipPrimitive.Trigger;
const TooltipContent = defineComponent((componentProps: any, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  expose({
    get element() {
      return resolveElement(forwardedElement.value);
    }
  });
  const forwardedElement = shallowRef();
  return () => {
    return <TooltipPrimitive.Portal v-slots={{
      default: () => [<TooltipPrimitive.Content ref={forwardedElement} sideOffset={componentProps.sideOffset === undefined ? 4 : componentProps.sideOffset} collisionPadding={componentProps.collisionPadding === undefined ? 8 : componentProps.collisionPadding} class={cn("z-50 overflow-hidden rounded-md border bg-popover px-3 py-1.5 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 origin-[--reka-tooltip-content-transform-origin]", componentProps.className)} {...componentAttrs} v-slots={{
        default: () => [componentSlots.default?.()]
      }} />]
    }} />;
  };
}, {
  name: "TooltipContent",
  inheritAttrs: false,
  props: ["className", "sideOffset", "collisionPadding"]
});
TooltipContent;
export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
