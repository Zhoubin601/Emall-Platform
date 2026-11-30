import { defineComponent, h, inject, provide, useId, type InjectionKey, type PropType, type VNodeChild } from 'vue';
import { Slot } from 'reka-ui';
import { cn } from '@/lib/utils';
import { Label } from './label';
type Control = {
  read: (name: string) => any;
  write: (name: string, value: any) => void;
  errors: Record<string, {
    message: string;
  }>;
};
const fieldKey = Symbol() as InjectionKey<{
  name: string;
  control: Control;
}>;
const idKey = Symbol() as InjectionKey<string>;
export const Form = defineComponent({
  inheritAttrs: false,
  setup(_, {
    slots
  }) {
    return () => slots.default?.();
  }
});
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
      type: Function as PropType<(context: {
        field: any;
      }) => VNodeChild>,
      required: true
    }
  },
  setup(props) {
    provide(fieldKey, props);
    function change(input: any) {
      props.control.write(props.name, input instanceof Event ? (input.target as HTMLInputElement).value : input);
    }
    return () => props.render({
      field: {
        name: props.name,
        value: props.control.read(props.name),
        onInput: change,
        onChange: change
      }
    });
  }
});
function useField() {
  const field = inject(fieldKey);
  const id = inject(idKey);
  return {
    get error() {
      return field?.control.errors[field.name];
    },
    inputId: id + '-form-item',
    descriptionId: id + '-form-item-description',
    messageId: id + '-form-item-message'
  };
}
export const FormItem = defineComponent({
  props: ['className'],
  setup(props, {
    slots
  }) {
    provide(idKey, useId());
    return () => <div class={cn('space-y-2', props.className)}>{slots.default?.()}</div>;
  }
});
export const FormLabel = defineComponent({
  props: ['className'],
  setup(props, {
    slots
  }) {
    const field = useField();
    return () => <Label className={cn(field.error && 'text-destructive', props.className)} htmlFor={field.inputId} v-slots={slots} />;
  }
});
export const FormControl = defineComponent({
  setup(_, {
    slots
  }) {
    const field = useField();
    return () => h(Slot, { id: field.inputId, "aria-describedby": field.descriptionId + (field.error ? " " + field.messageId : ""), "aria-invalid": !!field.error }, slots);
  }
});
export const FormDescription = defineComponent({
  props: ['className'],
  setup(props, {
    slots
  }) {
    const field = useField();
    return () => <p id={field.descriptionId} class={cn('text-sm text-muted-foreground', props.className)}>{slots.default?.()}</p>;
  }
});
export const FormMessage = defineComponent({
  props: ['className'],
  setup(props, {
    slots
  }) {
    const field = useField();
    return () => {
      const body = field.error?.message ?? slots.default?.();
      return body ? <p id={field.messageId} class={cn('text-sm font-medium text-destructive', props.className)}>{body}</p> : null;
    };
  }
});
