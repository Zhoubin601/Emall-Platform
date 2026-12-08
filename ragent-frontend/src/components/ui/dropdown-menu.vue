<script lang="ts">
import { createVNode, mergeProps, defineComponent, shallowRef } from "vue";
import { resolveElement, type NativeAttributes } from "@/composables/component";
import * as DropdownMenuPrimitive from "@/components/ui/primitives/dropdown-menu";
import { Check, ChevronRight, Circle } from "lucide-vue-next";
import { cn } from "@/lib/utils";
const DropdownMenu = DropdownMenuPrimitive.Root;
const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;
const DropdownMenuGroup = DropdownMenuPrimitive.Group;
const DropdownMenuPortal = DropdownMenuPrimitive.Portal;
const DropdownMenuSub = DropdownMenuPrimitive.Sub;
const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup;
const DropdownMenuSubTrigger = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        DropdownMenuPrimitive.SubTrigger,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "dropdown-menu-dropdown-menu-sub-trigger",
              componentProps.inset && "dropdown-menu-dropdown-menu-sub-trigger-2",
              componentProps.className
            )
          },
          componentAttrs
        ),
        {
          default: () => [
            componentSlots.default?.(),
            createVNode(
              ChevronRight,
              {
                class: "dropdown-menu-chevron-right"
              },
              null
            )
          ]
        }
      );
    };
  },
  {
    name: "DropdownMenuSubTrigger",
    inheritAttrs: false,
    props: ["className", "inset"]
  }
);

const DropdownMenuSubContent = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        DropdownMenuPrimitive.SubContent,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "dropdown-menu-dropdown-menu-sub-content",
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
    name: "DropdownMenuSubContent",
    inheritAttrs: false,
    props: ["className"]
  }
);

const DropdownMenuContent = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(DropdownMenuPortal, null, {
        default: () => [
          createVNode(
            DropdownMenuPrimitive.Content,
            mergeProps(
              {
                ref: forwardedElement,
                sideOffset: componentProps.sideOffset === undefined ? 4 : componentProps.sideOffset,
                class: cn(
                  "dropdown-menu-dropdown-menu-content",
                  componentProps.className
                )
              },
              componentAttrs
            ),
            {
              default: () => [componentSlots.default?.()]
            }
          )
        ]
      });
    };
  },
  {
    name: "DropdownMenuContent",
    inheritAttrs: false,
    props: ["className", "sideOffset"]
  }
);

const DropdownMenuItem = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        DropdownMenuPrimitive.Item,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "dropdown-menu-dropdown-menu-item",
              componentProps.inset && "dropdown-menu-dropdown-menu-sub-trigger-2",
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
    name: "DropdownMenuItem",
    inheritAttrs: false,
    props: ["className", "inset"]
  }
);

const DropdownMenuCheckboxItem = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        DropdownMenuPrimitive.CheckboxItem,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "dropdown-menu-dropdown-menu-checkbox-item",
              componentProps.className
            ),
            modelValue: componentProps.checked
          },
          componentAttrs
        ),
        {
          default: () => [
            createVNode(
              "span",
              {
                class: "dropdown-menu-marker"
              },
              [
                createVNode(DropdownMenuPrimitive.ItemIndicator, null, {
                  default: () => [
                    createVNode(
                      Check,
                      {
                        class: "dropdown-menu-check"
                      },
                      null
                    )
                  ]
                })
              ]
            ),
            componentSlots.default?.()
          ]
        }
      );
    };
  },
  {
    name: "DropdownMenuCheckboxItem",
    inheritAttrs: false,
    props: ["className", "checked"]
  }
);

const DropdownMenuRadioItem = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        DropdownMenuPrimitive.RadioItem,
        mergeProps(
          {
            value: componentProps.value,
            ref: forwardedElement,
            class: cn(
              "dropdown-menu-dropdown-menu-checkbox-item",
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
                class: "dropdown-menu-marker"
              },
              [
                createVNode(DropdownMenuPrimitive.ItemIndicator, null, {
                  default: () => [
                    createVNode(
                      Circle,
                      {
                        class: "dropdown-menu-circle"
                      },
                      null
                    )
                  ]
                })
              ]
            ),
            componentSlots.default?.()
          ]
        }
      );
    };
  },
  {
    name: "DropdownMenuRadioItem",
    inheritAttrs: false,
    props: ["className", "value"]
  }
);

const DropdownMenuLabel = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        DropdownMenuPrimitive.Label,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "dropdown-menu-dropdown-menu-label",
              componentProps.inset && "dropdown-menu-dropdown-menu-sub-trigger-2",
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
    name: "DropdownMenuLabel",
    inheritAttrs: false,
    props: ["className", "inset"]
  }
);

const DropdownMenuSeparator = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        DropdownMenuPrimitive.Separator,
        mergeProps(
          {
            ref: forwardedElement,
            class: cn("dropdown-menu-dropdown-menu-separator", componentProps.className)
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
    name: "DropdownMenuSeparator",
    inheritAttrs: false,
    props: ["className"]
  }
);

const DropdownMenuShortcut = ({ className, ...props }: NativeAttributes<HTMLSpanElement>) =>
  createVNode(
    "span",
    mergeProps(
      {
        class: cn("dropdown-menu-label", className)
      },
      props
    ),
    null
  );

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuGroup,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuRadioGroup
};
export default DropdownMenuContent;
</script>

<style scoped>
:global(.dropdown-menu-dropdown-menu-sub-trigger) {
  display: flex;
  cursor: default;
  user-select: none;
  align-items: center;
  border-radius: 0.375rem;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  outline: 2px solid transparent;
  outline-offset: 2px;
}

:global(.dropdown-menu-dropdown-menu-sub-trigger:focus) {
  background-color: hsl(var(--muted));
}

:global(.dropdown-menu-dropdown-menu-sub-trigger[data-state="open"]) {
  background-color: hsl(var(--muted));
}

:global(.dropdown-menu-dropdown-menu-sub-trigger-2) {
  padding-left: 2rem;
}

:global(.dropdown-menu-chevron-right) {
  margin-left: auto;
  height: 1rem;
  width: 1rem;
}

:global(.dropdown-menu-dropdown-menu-sub-content) {
  z-index: 50;
  min-width: 8rem;
  overflow: hidden;
  border-radius: 0.75rem;
  border-width: 1px;
  border-color: hsl(var(--border));
  background-color: hsl(var(--popover));
  padding: 0.25rem;
  color: hsl(var(--popover-foreground));
  --tw-shadow: 0 24px 60px -30px rgba(10, 10, 15, 0.65);
  --tw-shadow-colored: 0 24px 60px -30px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:where(.dropdown-menu-dropdown-menu-content):is(.dropdown-menu-dropdown-menu-content) {
  z-index: 50;
  min-width: 10rem;
  overflow: hidden;
  border-radius: 0.75rem;
  border-width: 1px;
  border-color: hsl(var(--border));
  background-color: hsl(var(--popover));
  padding: 0.25rem;
  color: hsl(var(--popover-foreground));
  --tw-shadow: 0 24px 60px -30px rgba(10, 10, 15, 0.65);
  --tw-shadow-colored: 0 24px 60px -30px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:global(.dropdown-menu-dropdown-menu-item) {
  position: relative;
  display: flex;
  cursor: default;
  user-select: none;
  align-items: center;
  border-radius: 0.375rem;
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  outline: 2px solid transparent;
  outline-offset: 2px;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.dropdown-menu-dropdown-menu-item:focus) {
  background-color: hsl(var(--muted));
  color: hsl(var(--foreground));
}

:global(.dropdown-menu-dropdown-menu-checkbox-item) {
  position: relative;
  display: flex;
  cursor: default;
  user-select: none;
  align-items: center;
  border-radius: 0.375rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  padding-left: 2rem;
  padding-right: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  outline: 2px solid transparent;
  outline-offset: 2px;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.dropdown-menu-dropdown-menu-checkbox-item:focus) {
  background-color: hsl(var(--muted));
  color: hsl(var(--foreground));
}

:global(.dropdown-menu-marker) {
  position: absolute;
  left: 0.5rem;
  display: flex;
  height: 0.875rem;
  width: 0.875rem;
  align-items: center;
  justify-content: center;
}

:global(.dropdown-menu-check) {
  height: 1rem;
  width: 1rem;
}

:global(.dropdown-menu-circle) {
  height: 0.5rem;
  width: 0.5rem;
  fill: currentColor;
}

:global(.dropdown-menu-dropdown-menu-label) {
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
}

:global(.dropdown-menu-dropdown-menu-separator) {
  margin-left: -0.25rem;
  margin-right: -0.25rem;
  margin-top: 0.25rem;
  margin-bottom: 0.25rem;
  height: 1px;
  background-color: hsl(var(--muted));
}

:global(.dropdown-menu-label) {
  margin-left: auto;
  font-size: 0.75rem;
  line-height: 1rem;
  letter-spacing: 0.1em;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}
</style>
