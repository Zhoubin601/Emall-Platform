import { defineStore } from 'pinia'
import { shallowReactive, toRef } from 'vue'

export function defineStateStore<State extends object>(
  id: string,
  initialize: (
    update: (patch: Partial<State> | ((state: State) => Partial<State>)) => void,
    read: () => State
  ) => State
) {
  return defineStore(id, () => {
    const state = shallowReactive({} as State)
    const update = (patch: Partial<State> | ((current: State) => Partial<State>)) => {
      Object.assign(state, typeof patch === 'function' ? patch(state) : patch)
    }
    Object.assign(state, initialize(update, () => state))
    const setup = {} as Record<keyof State, unknown>
    for (const key of Object.keys(state) as (keyof State)[]) {
      setup[key] = typeof state[key] === 'function' && !key.toString().endsWith('Abort')
        ? state[key]
        : toRef(state, key)
    }
    return setup as { [K in keyof State]: State[K] extends (...args: any[]) => any ? State[K] : ReturnType<typeof toRef<State, K>> }
  })
}
