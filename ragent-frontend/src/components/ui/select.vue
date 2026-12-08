<script lang="ts">
import { createVNode, mergeProps, defineComponent, shallowRef } from "vue";
import { resolveElement } from "@/composables/component";
import * as SelectPrimitive from "@/components/ui/primitives/select";
import { Check, ChevronDown, ChevronUp } from "lucide-vue-next";
import { cn } from "@/lib/utils";
const Select = SelectPrimitive.Root;
const SelectGroup = SelectPrimitive.Group;
const SelectValue = SelectPrimitive.Value;
const SelectTrigger = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        SelectPrimitive.Trigger,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "ui-select-trigger select-select-trigger",
              componentProps.className
            )
          },
          componentAttrs
        ),
        {
          default: () => [
            componentSlots.default?.(),
            createVNode(
              SelectPrimitive.Icon,
              {
                asChild: true
              },
              {
                default: () => [
                  createVNode(
                    ChevronDown,
                    {
                      class: "select-chevron-down"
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
    name: "SelectTrigger",
    inheritAttrs: false,
    props: ["className"]
  }
);

const SelectScrollUpButton = defineComponent(
  (componentProps: any, { attrs: componentAttrs, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        SelectPrimitive.ScrollUpButton,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "select-select-scroll-up-button",
              componentProps.className
            )
          },
          componentAttrs
        ),
        {
          default: () => [
            createVNode(
              ChevronUp,
              {
                class: "select-chevron-up"
              },
              null
            )
          ]
        }
      );
    };
  },
  {
    name: "SelectScrollUpButton",
    inheritAttrs: false,
    props: ["className"]
  }
);

const SelectScrollDownButton = defineComponent(
  (componentProps: any, { attrs: componentAttrs, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        SelectPrimitive.ScrollDownButton,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "select-select-scroll-up-button",
              componentProps.className
            )
          },
          componentAttrs
        ),
        {
          default: () => [
            createVNode(
              ChevronDown,
              {
                class: "select-chevron-up"
              },
              null
            )
          ]
        }
      );
    };
  },
  {
    name: "SelectScrollDownButton",
    inheritAttrs: false,
    props: ["className"]
  }
);

const SelectContent = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(SelectPrimitive.Portal, null, {
        default: () => [
          createVNode(
            SelectPrimitive.Content,
            mergeProps(
              {
                ref: forwardedElement,
                class: cn(
                  "ui-select-content data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 select-select-content",
                  (componentProps.position === undefined ? "popper" : componentProps.position) ===
                    "popper" &&
                    "select-select-content-2",
                  componentProps.className
                ),
                position: componentProps.position === undefined ? "popper" : componentProps.position
              },
              componentAttrs
            ),
            {
              default: () => [
                createVNode(SelectScrollUpButton, null, null),
                createVNode(
                  SelectPrimitive.Viewport,
                  {
                    class: cn(
                      "select-select-content-3",
                      (componentProps.position === undefined
                        ? "popper"
                        : componentProps.position) === "popper" &&
                        "select-select-content-4"
                    )
                  },
                  {
                    default: () => [componentSlots.default?.()]
                  }
                ),
                createVNode(SelectScrollDownButton, null, null)
              ]
            }
          )
        ]
      });
    };
  },
  {
    name: "SelectContent",
    inheritAttrs: false,
    props: ["className", "position"]
  }
);

const SelectLabel = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        SelectPrimitive.Label,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn("select-select-label", componentProps.className)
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
    name: "SelectLabel",
    inheritAttrs: false,
    props: ["className"]
  }
);

const SelectItem = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        SelectPrimitive.Item,
        mergeProps(
          {
            value: componentProps.value,
            ref: forwardedElement,
            class: cn(
              "ui-select-item select-select-item",
              componentProps.className
            )
          },
          componentAttrs
        ),
        {
          default: () => [
            createVNode(
              "span",
              {
                class: "select-marker"
              },
              [
                createVNode(SelectPrimitive.ItemIndicator, null, {
                  default: () => [
                    createVNode(
                      Check,
                      {
                        class: "select-chevron-up"
                      },
                      null
                    )
                  ]
                })
              ]
            ),
            createVNode(SelectPrimitive.ItemText, null, {
              default: () => [componentSlots.default?.()]
            })
          ]
        }
      );
    };
  },
  {
    name: "SelectItem",
    inheritAttrs: false,
    props: ["className", "value"]
  }
);

const SelectSeparator = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        SelectPrimitive.Separator,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn("select-select-separator", componentProps.className)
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
    name: "SelectSeparator",
    inheritAttrs: false,
    props: ["className"]
  }
);

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton
};
export default SelectContent;
</script>

<style scoped>
:global(.select-select-trigger) {
  display: flex;
  height: 2.5rem;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  border-radius: 0.375rem;
  border-width: 1px;
  border-color: hsl(var(--input));
  background-color: hsl(var(--background));
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-ring-offset-color: hsl(var(--background));
}

:global(.select-select-trigger::placeholder) {
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.select-select-trigger:focus) {
  outline: 2px solid transparent;
  outline-offset: 2px;
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-color: hsl(var(--ring));
  --tw-ring-offset-width: 2px;
}

:global(.select-select-trigger:disabled) {
  cursor: not-allowed;
  opacity: 0.5;
}

:global(.select-select-trigger>span) {
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}

:global(.select-chevron-down) {
  height: 1rem;
  width: 1rem;
  opacity: 0.5;
}

:global(.select-select-scroll-up-button) {
  display: flex;
  cursor: default;
  align-items: center;
  justify-content: center;
  padding-top: 0.25rem;
  padding-bottom: 0.25rem;
}

:global(.select-chevron-up) {
  height: 1rem;
  width: 1rem;
}

:where(.select-select-content):is(.select-select-content) {
  position: relative;
  z-index: 50;
  max-height: 24rem;
  min-width: 8rem;
  overflow: hidden;
  border-radius: 0.375rem;
  border-width: 1px;
  background-color: hsl(var(--popover));
  color: hsl(var(--popover-foreground));
  --tw-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
  --tw-shadow-colored: 0 4px 6px -1px var(--tw-shadow-color), 0 2px 4px -2px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.select-select-content-2):is(.select-select-content-2)[data-side="bottom"] {
  --tw-translate-y: 0.25rem;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:where(.select-select-content-2):is(.select-select-content-2)[data-side="left"] {
  --tw-translate-x: -0.25rem;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:where(.select-select-content-2):is(.select-select-content-2)[data-side="right"] {
  --tw-translate-x: 0.25rem;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:where(.select-select-content-2):is(.select-select-content-2)[data-side="top"] {
  --tw-translate-y: -0.25rem;
  transform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y));
}

:where(.select-select-content-3):is(.select-select-content-3) {
  padding: 0.25rem;
}

:where(.select-select-content-4):is(.select-select-content-4) {
  height: var(--reka-select-trigger-height);
  width: 100%;
  min-width: var(--reka-select-trigger-width);
}

:global(.select-select-label) {
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  padding-left: 2rem;
  padding-right: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
}

:global(.select-select-item) {
  position: relative;
  display: flex;
  width: 100%;
  cursor: default;
  user-select: none;
  align-items: center;
  border-radius: 0.125rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  padding-left: 2rem;
  padding-right: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  outline: 2px solid transparent;
  outline-offset: 2px;
}

:global(.select-select-item:focus) {
  background-color: hsl(var(--accent));
  color: hsl(var(--accent-foreground));
}

:global(.select-select-item[data-disabled]) {
  pointer-events: none;
  opacity: 0.5;
}

:global(.select-marker) {
  position: absolute;
  left: 0.5rem;
  display: flex;
  height: 0.875rem;
  width: 0.875rem;
  align-items: center;
  justify-content: center;
}

:global(.select-select-separator) {
  margin-left: -0.25rem;
  margin-right: -0.25rem;
  margin-top: 0.25rem;
  margin-bottom: 0.25rem;
  height: 1px;
  background-color: hsl(var(--muted));
}
</style>
