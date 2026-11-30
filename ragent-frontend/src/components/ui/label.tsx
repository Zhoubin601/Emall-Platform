import { resolveElement } from "@/composables/component";
import { defineComponent, shallowRef } from "vue";
import * as LabelPrimitive from "@/components/ui/primitives/label";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const labelVariants = cva("text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70");
const Label = defineComponent((componentProps: any, {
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
    return <LabelPrimitive.Root ref={forwardedElement} class={cn(labelVariants(), componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [componentSlots.default?.()]
    }} />;
  };
}, {
  name: "Label",
  inheritAttrs: false,
  props: ["className"]
});
Label;
export { Label };
