import type { NativeAttributes } from "@/composables/component";
import { resolveElement } from "@/composables/component";
import { defineComponent, computed, shallowRef } from "vue";
import { Slot } from "@/components/ui/primitives/slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const buttonVariants = cva("ui-button inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 ring-offset-background", {
  variants: {
    variant: {
      default: "bg-primary text-primary-foreground shadow-glow hover:bg-primary/90",
      secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
      ghost: "hover:bg-muted/70",
      outline: "border border-border bg-transparent hover:bg-muted/60",
      destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90"
    },
    size: {
      default: "h-10 px-5",
      sm: "h-8 px-3 text-xs",
      lg: "h-12 px-7 text-base",
      icon: "h-10 w-10 p-0"
    }
  },
  defaultVariants: {
    variant: "default",
    size: "default"
  }
});
export interface ButtonProps extends NativeAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  className?: string;
  onClick?: (event: MouseEvent) => void;
}
const Button = defineComponent((componentProps: ButtonProps, {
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
  const resolvedVariant = computed(() => componentProps.variant ?? "default");
  const Comp = computed(() => (componentProps.asChild === undefined ? false : componentProps.asChild) ? Slot : "button");
  return () => {
    return <Comp.value data-variant={resolvedVariant.value} class={cn(buttonVariants({
      variant: resolvedVariant.value,
      size: componentProps.size,
      className: componentProps.className
    }))} ref={forwardedElement} {...componentAttrs} v-slots={{
      default: () => [componentSlots.default?.()]
    }} />;
  };
}, {
  name: "Button",
  inheritAttrs: false,
  props: ["className", "variant", "size", "asChild"]
});
Button;
export { Button, buttonVariants };
