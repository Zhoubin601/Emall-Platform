<script lang="ts">
import { mergeProps, createVNode, defineComponent, shallowRef } from "vue";
import { resolveElement } from "@/composables/component";
import { cn } from "@/lib/utils";
const Card = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "div",
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "ui-card card-section",
              componentProps.className
            )
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "Card",
    inheritAttrs: false,
    props: ["className"]
  }
);

const CardHeader = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "div",
        mergeProps(
          {
            ref: forwardedElement,
            class: cn("ui-card-header card-stack", componentProps.className)
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "CardHeader",
    inheritAttrs: false,
    props: ["className"]
  }
);

const CardTitle = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "h3",
        mergeProps(
          {
            ref: forwardedElement,
            class: cn(
              "ui-card-title card-heading",
              componentProps.className
            )
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "CardTitle",
    inheritAttrs: false,
    props: ["className"]
  }
);

const CardDescription = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "p",
        mergeProps(
          {
            ref: forwardedElement,
            class: cn("ui-card-description card-text", componentProps.className)
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "CardDescription",
    inheritAttrs: false,
    props: ["className"]
  }
);

const CardContent = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "div",
        mergeProps(
          {
            ref: forwardedElement,
            class: cn("ui-card-content card-section-2", componentProps.className)
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "CardContent",
    inheritAttrs: false,
    props: ["className"]
  }
);

const CardFooter = defineComponent(
  (componentProps: any, { attrs: componentAttrs, slots: componentSlots, expose }) => {
    expose({
      get element() {
        return resolveElement(forwardedElement.value);
      }
    });
    const forwardedElement = shallowRef();
    return () => {
      return createVNode(
        "div",
        mergeProps(
          {
            ref: forwardedElement,
            class: cn("ui-card-footer card-section-3", componentProps.className)
          },
          componentAttrs
        ),
        [componentSlots.default?.()]
      );
    };
  },
  {
    name: "CardFooter",
    inheritAttrs: false,
    props: ["className"]
  }
);

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
export default Card;
</script>

<style scoped>
:where(.card-section):is(.card-section) {
  border-radius: 0.5rem;
  border-width: 1px;
  background-color: hsl(var(--card));
  color: hsl(var(--card-foreground));
  --tw-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  --tw-shadow-colored: 0 1px 2px 0 var(--tw-shadow-color);
  box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
}

:global(.card-stack) {
  display: flex;
  flex-direction: column;
  padding: 1.5rem;
}

:global(.card-stack > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.375rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.375rem * var(--tw-space-y-reverse));
}

:global(.card-heading) {
  font-size: 1.5rem;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.025em;
}

:global(.card-text) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.card-section-2) {
  padding: 1.5rem;
  padding-top: 0px;
}

:global(.card-section-3) {
  display: flex;
  align-items: center;
  padding: 1.5rem;
  padding-top: 0px;
}
</style>
