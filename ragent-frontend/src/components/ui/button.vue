<script lang="ts">
import { mergeProps, createVNode, defineComponent, computed, shallowRef } from "vue";
import type { NativeAttributes } from "@/composables/component";
import { resolveElement } from "@/composables/component";
import { Slot } from "@/components/ui/primitives/slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const buttonVariants = cva(
  "ui-button button-base",
  {
    variants: {
      variant: {
        default: "button-variant-default",
        secondary: "button-variant-secondary",
        ghost: "button-variant-ghost",
        outline: "button-variant-outline",
        destructive: "button-variant-destructive"
      },
      size: {
        default: "button-size-default",
        sm: "button-size-sm",
        lg: "button-size-lg",
        icon: "button-size-icon"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
);
export interface ButtonProps
  extends NativeAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  className?: string;
  onClick?: (event: MouseEvent) => void;
}
const Button = defineComponent(
  (componentProps: ButtonProps, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    const resolvedVariant = computed(() => componentProps.variant ?? "default");
    const Comp = computed(() =>
      (componentProps.asChild === undefined ? false : componentProps.asChild) ? Slot : "button"
    );
    return () => {
      return createVNode(
        Comp.value,
        mergeProps(
          {
            "data-variant": resolvedVariant.value,
            class: cn(
              buttonVariants({
                variant: resolvedVariant.value,
                size: componentProps.size,
                className: componentProps.className
              })
            ),
            ref: forwardedElement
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
    name: "Button",
    inheritAttrs: false,
    props: ["className", "variant", "size", "asChild"]
  }
);

export { Button, buttonVariants };
export default Button;
</script>

<style scoped>
:global(.button-base) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  white-space: nowrap;
  border-radius: 9999px;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  --tw-ring-offset-color: hsl(var(--background));
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:global(.button-base:focus-visible) {
  outline: 2px solid transparent;
  outline-offset: 2px;
  --tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);
  --tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  box-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000);
  --tw-ring-color: hsl(var(--ring));
  --tw-ring-offset-width: 2px;
}

:global(.button-base:disabled) {
  pointer-events: none;
  opacity: 0.5;
}

:global(.button-variant-default) {
  background-color: hsl(var(--primary));
  color: hsl(var(--primary-foreground));
  --tw-shadow: 0 0 0 1px rgba(59, 130, 246, 0.2), 0 16px 40px rgba(59, 130, 246, 0.25);
  --tw-shadow-colored: 0 0 0 1px var(--tw-shadow-color), 0 16px 40px var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:global(.button-variant-default:hover) {
  background-color: hsl(var(--primary) / 0.9);
}

:global(.button-variant-secondary) {
  background-color: hsl(var(--secondary));
  color: hsl(var(--secondary-foreground));
}

:global(.button-variant-secondary:hover) {
  background-color: hsl(var(--secondary) / 0.8);
}

:global(.button-variant-ghost:hover) {
  background-color: hsl(var(--muted) / 0.7);
}

:global(.button-variant-outline) {
  border-width: 1px;
  border-color: hsl(var(--border));
  background-color: transparent;
}

:global(.button-variant-outline:hover) {
  background-color: hsl(var(--muted) / 0.6);
}

:global(.button-variant-destructive) {
  background-color: hsl(var(--destructive));
  color: hsl(var(--destructive-foreground));
}

:global(.button-variant-destructive:hover) {
  background-color: hsl(var(--destructive) / 0.9);
}

:global(.button-size-default) {
  height: 2.5rem;
  padding-left: 1.25rem;
  padding-right: 1.25rem;
}

:global(.button-size-sm) {
  height: 2rem;
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  font-size: 0.75rem;
  line-height: 1rem;
}

:global(.button-size-lg) {
  height: 3rem;
  padding-left: 1.75rem;
  padding-right: 1.75rem;
  font-size: 1rem;
  line-height: 1.5rem;
}

:global(.button-size-icon) {
  height: 2.5rem;
  width: 2.5rem;
  padding: 0px;
}
</style>
