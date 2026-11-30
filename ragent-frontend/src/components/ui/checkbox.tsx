import { resolveElement } from "@/composables/component";
import { defineComponent, shallowRef } from "vue";
import * as CheckboxPrimitive from "@/components/ui/primitives/checkbox";
import { Check } from "lucide-vue-next";
import { cn } from "@/lib/utils";
type CheckboxProps = {
  className?: string;
  modelValue?: boolean | "indeterminate";
  defaultValue?: boolean | "indeterminate";
  disabled?: boolean;
  id?: string;
  name?: string;
  required?: boolean;
  "onUpdate:modelValue"?: (value: boolean | "indeterminate") => void;
};
const Checkbox = defineComponent((componentProps: CheckboxProps, {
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
    return <CheckboxPrimitive.Root ref={forwardedElement} class={cn("peer h-4 w-4 shrink-0 rounded border border-border shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground", componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [<CheckboxPrimitive.Indicator class="flex items-center justify-center text-current" v-slots={{
        default: () => [<Check class="h-3.5 w-3.5" />]
      }} />]
    }} />;
  };
}, {
  name: "Checkbox",
  inheritAttrs: false,
  props: ["className"]
});
Checkbox;
export { Checkbox };
