import type { NativeAttributes } from "@/composables/component";
import { resolveElement } from "@/composables/component";
import { defineComponent, shallowRef } from "vue";
import { cn } from "@/lib/utils";
export interface TextareaProps extends NativeAttributes<HTMLTextAreaElement> {
  className?: string;
  onInput?: (event: Event) => void;
  onKeydown?: (event: KeyboardEvent) => void;
}
const Textarea = defineComponent((componentProps: TextareaProps, {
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
    return <textarea class={cn("ui-textarea flex min-h-[80px] w-full rounded-2xl border border-input bg-background/80 px-4 py-3 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", componentProps.className)} ref={forwardedElement} {...componentAttrs}>{componentSlots.default?.()}</textarea>;
  };
}, {
  name: "Textarea",
  inheritAttrs: false,
  props: ["className"]
});
Textarea;
export { Textarea };
