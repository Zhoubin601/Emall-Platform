import { resolveElement } from "@/composables/component";
import { defineComponent, shallowRef } from "vue";
import { cn } from "@/lib/utils";
const Card = defineComponent((componentProps: any, {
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
    return <div ref={forwardedElement} class={cn("ui-card rounded-lg border bg-card text-card-foreground shadow-sm", componentProps.className)} {...componentAttrs}>{componentSlots.default?.()}</div>;
  };
}, {
  name: "Card",
  inheritAttrs: false,
  props: ["className"]
});
Card;
const CardHeader = defineComponent((componentProps: any, {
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
    return <div ref={forwardedElement} class={cn("ui-card-header flex flex-col space-y-1.5 p-6", componentProps.className)} {...componentAttrs}>{componentSlots.default?.()}</div>;
  };
}, {
  name: "CardHeader",
  inheritAttrs: false,
  props: ["className"]
});
CardHeader;
const CardTitle = defineComponent((componentProps: any, {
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
    return <h3 ref={forwardedElement} class={cn("ui-card-title text-2xl font-semibold leading-none tracking-tight", componentProps.className)} {...componentAttrs}>{componentSlots.default?.()}</h3>;
  };
}, {
  name: "CardTitle",
  inheritAttrs: false,
  props: ["className"]
});
CardTitle;
const CardDescription = defineComponent((componentProps: any, {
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
    return <p ref={forwardedElement} class={cn("ui-card-description text-sm text-muted-foreground", componentProps.className)} {...componentAttrs}>{componentSlots.default?.()}</p>;
  };
}, {
  name: "CardDescription",
  inheritAttrs: false,
  props: ["className"]
});
CardDescription;
const CardContent = defineComponent((componentProps: any, {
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
    return <div ref={forwardedElement} class={cn("ui-card-content p-6 pt-0", componentProps.className)} {...componentAttrs}>{componentSlots.default?.()}</div>;
  };
}, {
  name: "CardContent",
  inheritAttrs: false,
  props: ["className"]
});
CardContent;
const CardFooter = defineComponent((componentProps: any, {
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
    return <div ref={forwardedElement} class={cn("ui-card-footer flex items-center p-6 pt-0", componentProps.className)} {...componentAttrs}>{componentSlots.default?.()}</div>;
  };
}, {
  name: "CardFooter",
  inheritAttrs: false,
  props: ["className"]
});
CardFooter;
export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
