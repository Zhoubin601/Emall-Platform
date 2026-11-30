import { resolveElement, type NativeAttributes } from "@/composables/component";
import { defineComponent, shallowRef } from "vue";
import * as DropdownMenuPrimitive from "@/components/ui/primitives/dropdown-menu";
import { Check, ChevronRight, Circle } from "lucide-vue-next";
import { cn } from "@/lib/utils";
const DropdownMenu = DropdownMenuPrimitive.Root;
const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;
const DropdownMenuGroup = DropdownMenuPrimitive.Group;
const DropdownMenuPortal = DropdownMenuPrimitive.Portal;
const DropdownMenuSub = DropdownMenuPrimitive.Sub;
const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup;
const DropdownMenuSubTrigger = defineComponent((componentProps: any, {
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
    return <DropdownMenuPrimitive.SubTrigger ref={forwardedElement} class={cn("flex cursor-default select-none items-center rounded-md px-2 py-1.5 text-sm outline-none focus:bg-muted data-[state=open]:bg-muted", componentProps.inset && "pl-8", componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [componentSlots.default?.(), <ChevronRight class="ml-auto h-4 w-4" />]
    }} />;
  };
}, {
  name: "DropdownMenuSubTrigger",
  inheritAttrs: false,
  props: ["className", "inset"]
});
DropdownMenuSubTrigger;
const DropdownMenuSubContent = defineComponent((componentProps: any, {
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
    return <DropdownMenuPrimitive.SubContent ref={forwardedElement} class={cn("z-50 min-w-[8rem] overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-soft", componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [componentSlots.default?.()]
    }} />;
  };
}, {
  name: "DropdownMenuSubContent",
  inheritAttrs: false,
  props: ["className"]
});
DropdownMenuSubContent;
const DropdownMenuContent = defineComponent((componentProps: any, {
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
    return <DropdownMenuPortal v-slots={{
      default: () => [<DropdownMenuPrimitive.Content ref={forwardedElement} sideOffset={componentProps.sideOffset === undefined ? 4 : componentProps.sideOffset} class={cn("z-50 min-w-[10rem] overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-soft", componentProps.className)} {...componentAttrs} v-slots={{
        default: () => [componentSlots.default?.()]
      }} />]
    }} />;
  };
}, {
  name: "DropdownMenuContent",
  inheritAttrs: false,
  props: ["className", "sideOffset"]
});
DropdownMenuContent;
const DropdownMenuItem = defineComponent((componentProps: any, {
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
    return <DropdownMenuPrimitive.Item ref={forwardedElement} class={cn("relative flex cursor-default select-none items-center rounded-md px-2 py-1.5 text-sm outline-none transition-colors focus:bg-muted focus:text-foreground", componentProps.inset && "pl-8", componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [componentSlots.default?.()]
    }} />;
  };
}, {
  name: "DropdownMenuItem",
  inheritAttrs: false,
  props: ["className", "inset"]
});
DropdownMenuItem;
const DropdownMenuCheckboxItem = defineComponent((componentProps: any, {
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
    return <DropdownMenuPrimitive.CheckboxItem ref={forwardedElement} class={cn("relative flex cursor-default select-none items-center rounded-md py-1.5 pl-8 pr-2 text-sm outline-none transition-colors focus:bg-muted focus:text-foreground", componentProps.className)} modelValue={componentProps.checked} {...componentAttrs} v-slots={{
      default: () => [<span class="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <DropdownMenuPrimitive.ItemIndicator v-slots={{
          default: () => [<Check class="h-4 w-4" />]
        }} />
    </span>, componentSlots.default?.()]
    }} />;
  };
}, {
  name: "DropdownMenuCheckboxItem",
  inheritAttrs: false,
  props: ["className", "checked"]
});
DropdownMenuCheckboxItem;
const DropdownMenuRadioItem = defineComponent((componentProps: any, {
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
    return <DropdownMenuPrimitive.RadioItem value={componentProps.value} ref={forwardedElement} class={cn("relative flex cursor-default select-none items-center rounded-md py-1.5 pl-8 pr-2 text-sm outline-none transition-colors focus:bg-muted focus:text-foreground", componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [<span class="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <DropdownMenuPrimitive.ItemIndicator v-slots={{
          default: () => [<Circle class="h-2 w-2 fill-current" />]
        }} />
    </span>, componentSlots.default?.()]
    }} />;
  };
}, {
  name: "DropdownMenuRadioItem",
  inheritAttrs: false,
  props: ["className", "value"]
});
DropdownMenuRadioItem;
const DropdownMenuLabel = defineComponent((componentProps: any, {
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
    return <DropdownMenuPrimitive.Label ref={forwardedElement} class={cn("px-2 py-1.5 text-sm font-semibold", componentProps.inset && "pl-8", componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [componentSlots.default?.()]
    }} />;
  };
}, {
  name: "DropdownMenuLabel",
  inheritAttrs: false,
  props: ["className", "inset"]
});
DropdownMenuLabel;
const DropdownMenuSeparator = defineComponent((componentProps: any, {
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
    return <DropdownMenuPrimitive.Separator ref={forwardedElement} class={cn("-mx-1 my-1 h-px bg-muted", componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [componentSlots.default?.()]
    }} />;
  };
}, {
  name: "DropdownMenuSeparator",
  inheritAttrs: false,
  props: ["className"]
});
DropdownMenuSeparator;
const DropdownMenuShortcut = ({
  className,
  ...props
}: NativeAttributes<HTMLSpanElement>) => <span class={cn("ml-auto text-xs tracking-widest text-muted-foreground", className)} {...props} />;
DropdownMenuShortcut;
export { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuCheckboxItem, DropdownMenuRadioItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuGroup, DropdownMenuPortal, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuRadioGroup };
