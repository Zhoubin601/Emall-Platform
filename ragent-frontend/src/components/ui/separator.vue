<script lang="ts">
import { mergeProps, createVNode, defineComponent, shallowRef } from "vue";
import { resolveElement } from "@/composables/component";
import * as SeparatorPrimitive from "@/components/ui/primitives/separator";
import { cn } from "@/lib/utils";
const Separator = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        SeparatorPrimitive.Root,
        mergeProps(
          {
            ref: forwardedElement,
            decorative: componentProps.decorative === undefined ? true : componentProps.decorative,
            orientation:
              componentProps.orientation === undefined ? "horizontal" : componentProps.orientation,
            class: cn(
              "separator-separator",
              (componentProps.orientation === undefined
                ? "horizontal"
                : componentProps.orientation) === "horizontal"
                ? "separator-separator-2"
                : "separator-separator-3",
              componentProps.className
            )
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
    name: "Separator",
    inheritAttrs: false,
    props: ["className", "orientation", "decorative"]
  }
);

export { Separator };
export default Separator;
</script>

<style scoped>
:where(.separator-separator):is(.separator-separator) {
  flex-shrink: 0;
  background-color: hsl(var(--border));
}

:where(.separator-separator-2):is(.separator-separator-2) {
  height: 1px;
  width: 100%;
}

:where(.separator-separator-3):is(.separator-separator-3) {
  height: 100%;
  width: 1px;
}
</style>
