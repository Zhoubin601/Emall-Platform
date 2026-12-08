<script lang="ts">
import {
  defineComponent,
  h,
  inject,
  provide,
  useId,
  type InjectionKey,
  type PropType,
  type SlotsType,
  type VNodeChild,
  createVNode
} from "vue";
import { Slot } from "reka-ui";
import { cn } from "@/lib/utils";
import { Label } from "./label.vue";
type Control = {
  read: (name: string) => any;
  write: (name: string, value: any) => void;
  errors: Record<
    string,
    {
      message: string;
    }
  >;
};
const fieldKey = Symbol() as InjectionKey<{
  name: string;
  control: Control;
}>;
const idKey = Symbol() as InjectionKey<string>;
export const Form = defineComponent({
  inheritAttrs: false,
  setup(_, { slots }) {
    return () => slots.default?.();
  }
});
type FieldBindings = {
  name: string;
  value: any;
  onInput: (value: unknown) => void;
  onChange: (value: unknown) => void;
};

export const FormField = defineComponent({
  props: {
    name: {
      type: String,
      required: true
    },
    control: {
      type: Object as PropType<Control>,
      required: true
    },
    render: {
      type: Function as PropType<(context: { field: FieldBindings }) => VNodeChild>
    }
  },
  slots: Object as SlotsType<{ default: { field: FieldBindings } }>,
  setup(props, { slots }) {
    provide(fieldKey, props);
    function change(input: unknown) {
      props.control.write(
        props.name,
        input instanceof Event ? (input.target as HTMLInputElement).value : input
      );
    }
    return () => {
      const context = {
        field: {
          name: props.name,
          value: props.control.read(props.name),
          onInput: change,
          onChange: change
        }
      };
      return props.render ? props.render(context) : slots.default?.(context);
    };
  }
});
function useField() {
  const field = inject(fieldKey);
  const id = inject(idKey);
  return {
    get error() {
      return field?.control.errors[field.name];
    },
    inputId: id + "-form-item",
    descriptionId: id + "-form-item-description",
    messageId: id + "-form-item-message"
  };
}
export const FormItem = defineComponent({
  props: ["className"],
  setup(props, { slots }) {
    provide(idKey, useId());
    return () =>
      createVNode(
        "div",
        {
          class: cn("form-stack", props.className)
        },
        [slots.default?.()]
      );
  }
});
export const FormLabel = defineComponent({
  props: ["className"],
  setup(props, { slots }) {
    const field = useField();
    return () =>
      createVNode(
        Label,
        {
          className: cn(field.error && "form-label", props.className),
          htmlFor: field.inputId
        },
        slots
      );
  }
});
export const FormControl = defineComponent({
  setup(_, { slots }) {
    const field = useField();
    return () =>
      h(
        Slot,
        {
          id: field.inputId,
          "aria-describedby": field.descriptionId + (field.error ? " " + field.messageId : ""),
          "aria-invalid": !!field.error
        },
        slots
      );
  }
});
export const FormDescription = defineComponent({
  props: ["className"],
  setup(props, { slots }) {
    const field = useField();
    return () =>
      createVNode(
        "p",
        {
          id: field.descriptionId,
          class: cn("form-text", props.className)
        },
        [slots.default?.()]
      );
  }
});
export const FormMessage = defineComponent({
  props: ["className"],
  setup(props, { slots }) {
    const field = useField();
    return () => {
      const body = field.error?.message ?? slots.default?.();
      return body
        ? createVNode(
            "p",
            {
              id: field.messageId,
              class: cn("form-text-2", props.className)
            },
            [body]
          )
        : null;
    };
  }
});
export default FormField;
</script>

<style scoped>
:global(.form-stack > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:global(.form-label) {
  color: hsl(var(--destructive));
}

:global(.form-text) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:global(.form-text-2) {
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 500;
  color: hsl(var(--destructive));
}
</style>
