import { resolveElement } from "@/composables/component";
import { defineComponent, shallowRef } from "vue";
import * as SelectPrimitive from "@/components/ui/primitives/select";
import { Check, ChevronDown, ChevronUp } from "lucide-vue-next";
import { cn } from "@/lib/utils";
const Select = SelectPrimitive.Root;
const SelectGroup = SelectPrimitive.Group;
const SelectValue = SelectPrimitive.Value;
const SelectTrigger = defineComponent((componentProps: any, {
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
    return <SelectPrimitive.Trigger ref={forwardedElement} class={cn("ui-select-trigger flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1", componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [componentSlots.default?.(), <SelectPrimitive.Icon asChild v-slots={{
        default: () => [<ChevronDown class="h-4 w-4 opacity-50" />]
      }} />]
    }} />;
  };
}, {
  name: "SelectTrigger",
  inheritAttrs: false,
  props: ["className"]
});
SelectTrigger;
const SelectScrollUpButton = defineComponent((componentProps: any, {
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
    return <SelectPrimitive.ScrollUpButton ref={forwardedElement} class={cn("flex cursor-default items-center justify-center py-1", componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [<ChevronUp class="h-4 w-4" />]
    }} />;
  };
}, {
  name: "SelectScrollUpButton",
  inheritAttrs: false,
  props: ["className"]
});
SelectScrollUpButton;
const SelectScrollDownButton = defineComponent((componentProps: any, {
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
    return <SelectPrimitive.ScrollDownButton ref={forwardedElement} class={cn("flex cursor-default items-center justify-center py-1", componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [<ChevronDown class="h-4 w-4" />]
    }} />;
  };
}, {
  name: "SelectScrollDownButton",
  inheritAttrs: false,
  props: ["className"]
});
SelectScrollDownButton;
const SelectContent = defineComponent((componentProps: any, {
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
    return <SelectPrimitive.Portal v-slots={{
      default: () => [<SelectPrimitive.Content ref={forwardedElement} class={cn("ui-select-content relative z-50 max-h-96 min-w-[8rem] overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2", (componentProps.position === undefined ? "popper" : componentProps.position) === "popper" && "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1", componentProps.className)} position={componentProps.position === undefined ? "popper" : componentProps.position} {...componentAttrs} v-slots={{
        default: () => [<SelectScrollUpButton />, <SelectPrimitive.Viewport class={cn("p-1", (componentProps.position === undefined ? "popper" : componentProps.position) === "popper" && "h-[var(--reka-select-trigger-height)] w-full min-w-[var(--reka-select-trigger-width)]")} v-slots={{
          default: () => [componentSlots.default?.()]
        }} />, <SelectScrollDownButton />]
      }} />]
    }} />;
  };
}, {
  name: "SelectContent",
  inheritAttrs: false,
  props: ["className", "position"]
});
SelectContent;
const SelectLabel = defineComponent((componentProps: any, {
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
    return <SelectPrimitive.Label ref={forwardedElement} class={cn("py-1.5 pl-8 pr-2 text-sm font-semibold", componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [componentSlots.default?.()]
    }} />;
  };
}, {
  name: "SelectLabel",
  inheritAttrs: false,
  props: ["className"]
});
SelectLabel;
const SelectItem = defineComponent((componentProps: any, {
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
    return <SelectPrimitive.Item value={componentProps.value} ref={forwardedElement} class={cn("ui-select-item relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50", componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [<span class="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <SelectPrimitive.ItemIndicator v-slots={{
          default: () => [<Check class="h-4 w-4" />]
        }} />
    </span>, <SelectPrimitive.ItemText v-slots={{
        default: () => [componentSlots.default?.()]
      }} />]
    }} />;
  };
}, {
  name: "SelectItem",
  inheritAttrs: false,
  props: ["className", "value"]
});
SelectItem;
const SelectSeparator = defineComponent((componentProps: any, {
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
    return <SelectPrimitive.Separator ref={forwardedElement} class={cn("-mx-1 my-1 h-px bg-muted", componentProps.className)} {...componentAttrs} v-slots={{
      default: () => [componentSlots.default?.()]
    }} />;
  };
}, {
  name: "SelectSeparator",
  inheritAttrs: false,
  props: ["className"]
});
SelectSeparator;
export { Select, SelectGroup, SelectValue, SelectTrigger, SelectContent, SelectLabel, SelectItem, SelectSeparator, SelectScrollUpButton, SelectScrollDownButton };
