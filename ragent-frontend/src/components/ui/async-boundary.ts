import { defineComponent, h, Suspense, type PropType, type VNodeChild } from 'vue'

export const AsyncBoundary = defineComponent({
  props: { fallback: null as unknown as PropType<VNodeChild> },
  setup(props, { slots }) {
    return () => h(Suspense, null, { default: slots.default, fallback: () => props.fallback })
  }
})
