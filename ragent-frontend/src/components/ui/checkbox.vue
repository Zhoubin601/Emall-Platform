<script lang="ts">
import { createVNode, mergeProps, defineComponent, shallowRef } from "vue";
import { resolveElement } from "@/composables/component";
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
const Checkbox = defineComponent(
  (componentProps: CheckboxProps, { attrs: componentAttrs, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        CheckboxPrimitive.Root,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "peer checkbox-checkbox",
              componentProps.className
            )
          },
          componentAttrs
        ),
        {
          default: () => [
            createVNode(
              CheckboxPrimitive.Indicator,
              {
                class: "checkbox-checkbox-2"
              },
              {
                default: () => [
                  createVNode(
                    Check,
                    {
                      class: "checkbox-check"
                    },
                    null
                  )
                ]
              }
            )
          ]
        }
      );
    };
  },
  {
    name: "Checkbox",
    inheritAttrs: false,
    props: ["className"]
  }
);

export { Checkbox };
export default Checkbox;
</script>

<style scoped>
:where(.checkbox-checkbox):is(.checkbox-checkbox) {
  height: 1rem;
  width: 1rem;
  flex-shrink: 0;
  border-radius: 0.25rem;
  border-width: 1px;
  border-color: hsl(var(--border));
  --tw-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1);
  --tw-shadow-colored: 0 1px 3px 0 var(--tw-shadow-color), 0 1px 2px -1px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.checkbox-checkbox):is(.checkbox-checkbox):focus-visible {
  outline: 2px solid transparent;
  outline-offset: 2px;
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-color: hsl(var(--ring));
}

:where(.checkbox-checkbox):is(.checkbox-checkbox):disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

:where(.checkbox-checkbox):is(.checkbox-checkbox)[data-state="checked"] {
  background-color: hsl(var(--primary));
  color: hsl(var(--primary-foreground));
}

:where(.checkbox-checkbox-2):is(.checkbox-checkbox-2) {
  display: flex;
  align-items: center;
  justify-content: center;
  color: currentColor;
}

:where(.checkbox-check):is(.checkbox-check) {
  height: 0.875rem;
  width: 0.875rem;
}
</style>
