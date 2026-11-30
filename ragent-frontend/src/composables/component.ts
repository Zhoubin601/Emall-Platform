import {
  onMounted, onUnmounted, watch,
  type ShallowRef, type VNodeChild
} from 'vue'

type ElementEvent<E extends Event, T> = Omit<E, 'target' | 'currentTarget'> & { target: T; currentTarget: T }
export type FormEvent<T = HTMLFormElement> = ElementEvent<SubmitEvent, T>
export type ChangeEvent<T = HTMLInputElement> = ElementEvent<Event, T>
export type MouseInputEvent<T = HTMLElement> = ElementEvent<MouseEvent, T>
export type KeyboardInputEvent<T = HTMLElement> = ElementEvent<KeyboardEvent, T>
export type ClipboardInputEvent<T = HTMLElement> = ElementEvent<ClipboardEvent, T>
export type DragInputEvent<T = HTMLElement> = ElementEvent<DragEvent, T>
export type NativeAttributes<T = HTMLElement> = Record<string, any>
export type ComponentAttrs<C> = Record<string, any>
export type ComponentElement<C> = HTMLElement
export type PropsWithChildren<P = {}> = P & { children?: VNodeChild }

export function refSetter<T>(state: ShallowRef<T>) {
  return (next: T | ((value: T) => T)) => {
    state.value = typeof next === 'function' ? (next as (value: T) => T)(state.value) : next
  }
}

type Effect = () => void | (() => void)
export function mountEffect(effect: Effect) {
  let dispose: void | (() => void)
  onMounted(() => { dispose = effect() })
  onUnmounted(() => dispose?.())
}

export function watchEffectWithCleanup(effect: Effect, dependencies: () => readonly unknown[]) {
  let stop: (() => void) | undefined
  onMounted(() => {
    const sources = dependencies().map((_, index) => () => dependencies()[index])
    stop = watch(sources, (_, __, cleanup) => {
      const dispose = effect()
      if (dispose) cleanup(dispose)
    }, { immediate: true, flush: 'post' })
  })
  onUnmounted(() => stop?.())
}

export function resolveElement<T>(instance: any): T | null {
  return instance?.element ?? (instance?.scrollToIndex ? instance : instance?.$el ?? instance) ?? null
}

