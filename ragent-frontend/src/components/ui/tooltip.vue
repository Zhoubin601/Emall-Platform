<script lang="ts">
import { mergeProps, createVNode, defineComponent, shallowRef } from "vue";
import { resolveElement } from "@/composables/component";
import * as TooltipPrimitive from "@/components/ui/primitives/tooltip";
import { cn } from "@/lib/utils";
const TooltipProvider = TooltipPrimitive.Provider;
const Tooltip = TooltipPrimitive.Root;
const TooltipTrigger = TooltipPrimitive.Trigger;
const TooltipContent = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(TooltipPrimitive.Portal, null, {
        default: () => [
          createVNode(
            TooltipPrimitive.Content,
            mergeProps(
              {
                ref: forwardedElement,
                sideOffset: componentProps.sideOffset === undefined ? 4 : componentProps.sideOffset,
                collisionPadding:
                  componentProps.collisionPadding === undefined
                    ? 8
                    : componentProps.collisionPadding,
                class: cn(
                  "animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 tooltip-tooltip-content",
                  componentProps.className
                )
              },
              componentAttrs
            ),
            {
              default: () => [componentSlots.default?.()]
            }
          )
        ]
      });
    };
  },
  {
    name: "TooltipContent",
    inheritAttrs: false,
    props: ["className", "sideOffset", "collisionPadding"]
  }
);

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
export default TooltipContent;
</script>

<style scoped>
:where(.tooltip-tooltip-content):is(.tooltip-tooltip-content) {
  z-index: 50;
  transform-origin: var(--reka-tooltip-content-transform-origin);
  overflow: hidden;
  border-radius: 0.375rem;
  border-width: 1px;
  background-color: hsl(var(--popover));
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: hsl(var(--popover-foreground));
  --tw-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
  --tw-shadow-colored: 0 4px 6px -1px var(--tw-shadow-color), 0 2px 4px -2px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}
</style>
