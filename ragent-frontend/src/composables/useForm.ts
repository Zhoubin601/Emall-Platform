import { shallowReactive } from 'vue'
import type { ZodType } from 'zod'

interface Validation<T> {
  values?: T
  errors: Record<string, { message: string }>
}

export function zodResolver<T>(schema: ZodType<T>) {
  return async (values: unknown): Promise<Validation<T>> => {
    const result = await schema.safeParseAsync(values)
    if (result.success) return { values: result.data, errors: {} }
    const errors: Validation<T>['errors'] = {}
    for (const issue of result.error.issues) {
      const path = issue.path.join('.')
      errors[path] ??= { message: issue.message }
    }
    return { errors }
  }
}

export function useForm<Input extends object, Context = unknown, Output = Input>(options: {
  defaultValues: Input
  resolver?: (values: Input, context?: Context) => Promise<Validation<Output>>
}) {
  let defaults = { ...options.defaultValues }
  const values = shallowReactive({ ...defaults }) as Input
  const errors = shallowReactive<Validation<Output>['errors']>({})
  let handled = false

  function replaceErrors(next: Validation<Output>['errors']) {
    for (const key of Object.keys(errors)) delete errors[key]
    Object.assign(errors, next)
  }

  let validationId = 0
  async function validate() {
    const id = ++validationId
    const snapshot = { ...values }
    const result = await options.resolver?.(snapshot) ?? { values: snapshot as unknown as Output, errors: {} }
    if (id === validationId) replaceErrors(result.errors)
    return result
  }

  function setValue<Key extends keyof Input>(key: Key, value: Input[Key]) {
    values[key] = value
    if (handled) void validate()
  }

  function reset(next?: Input) {
    validationId++
    if (next) defaults = { ...next }
    for (const key of Object.keys(values)) {
      if (!(key in defaults)) delete values[key as keyof Input]
    }
    Object.assign(values, defaults)
    handled = false
    replaceErrors({})
  }

  function read<Key extends keyof Input>(key: Key) { return values[key] }

  const control = {
    read: (name: string): any => values[name as keyof Input],
    write: (name: string, value: any) => setValue(name as keyof Input, value),
    errors
  }

  return {
    control,
    watch: read,
    getValues: read,
    setValue,
    reset,
    setError: (name: keyof Input, error: { message?: string; type?: string }) => {
      errors[String(name)] = { message: error.message ?? "" }
    },
    handleSubmit: (submit: (value: Output) => unknown) => async (event?: Event) => {
      event?.preventDefault()
      handled = true
      const checked = await validate()
      if (checked.values !== undefined) await submit(checked.values)
    }
  }
}
