<script lang="ts">
import { mergeProps, createVNode, defineComponent, shallowRef } from "vue";
import { resolveElement } from "@/composables/component";
import * as LabelPrimitive from "@/components/ui/primitives/label";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const labelVariants = cva(
  "label-base"
);
const Label = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        LabelPrimitive.Root,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(labelVariants(), componentProps.className)
          },
          componentAttrs
        ),
        {
          default: () => [componentSlots.default?.()]
        }
      );
    };
  },
  {
    name: "Label",
    inheritAttrs: false,
    props: ["className"]
  }
);

export { Label };
export default Label;
</script>

<style scoped>
:global(.label-base) {
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1;
}

:global(.peer:disabled ~ .label-base) {
  cursor: not-allowed;
  opacity: 0.7;
}
</style>
