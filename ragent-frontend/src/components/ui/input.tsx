import type { NativeAttributes } from "@/composables/component";
import { resolveElement } from "@/composables/component";
import { defineComponent, shallowRef } from "vue";
import { cn } from "@/lib/utils";
export interface InputProps extends NativeAttributes<HTMLInputElement> {
  className?: string;
  type?: string;
  onInput?: (event: Event) => void;
  onChange?: (event: Event) => void;
  onKeydown?: (event: KeyboardEvent) => void;
}
const Input = defineComponent((componentProps: InputProps, {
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
    return <input type={componentProps.type} class={cn("ui-input flex h-11 w-full rounded-2xl border border-input bg-background/80 px-4 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", componentProps.className)} ref={forwardedElement} {...componentAttrs} />;
  };
}, {
  name: "Input",
  inheritAttrs: false,
  props: ["className", "type"]
});
Input;
export { Input };
