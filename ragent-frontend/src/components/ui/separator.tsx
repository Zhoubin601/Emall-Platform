import { resolveElement } from "@/composables/component";
import { defineComponent, shallowRef } from "vue";
import * as SeparatorPrimitive from "@/components/ui/primitives/separator";
import { cn } from "@/lib/utils";
const Separator = defineComponent((componentProps: any, {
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
    return <SeparatorPrimitive.Root ref={forwardedElement} decorative={componentProps.decorative === undefined ? true : componentProps.decorative} orientation={componentProps.orientation === undefined ? "horizontal" : componentProps.orientation} class={cn("shrink-0 bg-border", (componentProps.orientation === undefined ? "horizontal" : componentProps.orientation) === "horizontal" ? "h-[1px] w-full" : "h-full w-[1px]", componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [componentSlots.default?.()]
    }} />;
  };
}, {
  name: "Separator",
  inheritAttrs: false,
  props: ["className", "orientation", "decorative"]
});
Separator;
export { Separator };
