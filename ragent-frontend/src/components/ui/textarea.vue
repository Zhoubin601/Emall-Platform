<script lang="ts">
import { mergeProps, createVNode, defineComponent, shallowRef } from "vue";
import type { NativeAttributes } from "@/composables/component";
import { resolveElement } from "@/composables/component";
import { cn } from "@/lib/utils";
export interface TextareaProps extends NativeAttributes<HTMLTextAreaElement> {
  className?: string;
  onInput?: (event: Event) => void;
  onKeydown?: (event: KeyboardEvent) => void;
}
const Textarea = defineComponent(
  (componentProps: TextareaProps, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "textarea",
        mergeProps(
          {
            class: cn(
              "ui-textarea textarea-textarea",
              componentProps.className
            ),
            ref: forwardedElement
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "Textarea",
    inheritAttrs: false,
    props: ["className"]
  }
);

export { Textarea };
export default Textarea;
</script>

<style scoped>
:where(.textarea-textarea):is(.textarea-textarea) {
  display: flex;
  min-height: 80px;
  width: 100%;
  border-radius: 1rem;
  border-width: 1px;
  border-color: hsl(var(--input));
  background-color: hsl(var(--background) / 0.8);
  padding-left: 1rem;
  padding-right: 1rem;
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  --tw-shadow-colored: 0 1px 2px 0 var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.textarea-textarea):is(.textarea-textarea)::placeholder {
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.textarea-textarea):is(.textarea-textarea):focus-visible {
  outline: 2px solid transparent;
  outline-offset: 2px;
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-color: hsl(var(--ring));
}
</style>
