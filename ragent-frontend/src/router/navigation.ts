import { reactive, readonly } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter, type HistoryState, type RouteLocationRaw } from 'vue-router'

export { RouterLink as Link, RouterView as Outlet }

export function useNavigate() {
  const router = useRouter()
  return (to: RouteLocationRaw | number, options?: { replace?: boolean; state?: HistoryState }) => {
    if (typeof to === 'number') {
      router.go(to)
      return
    }
    const resolved = router.resolve(to)
    const target = options?.state
      ? { path: resolved.path, query: resolved.query, hash: resolved.hash, state: { ragentRouteState: options.state }, force: true }
      : to
    if (options?.replace) void router.replace(target)
    else void router.push(target)
  }
}

export function useParams<T extends Record<string, string>>() {
  const route = useRoute()
  return new Proxy({} as T, {
    get: (_, key: string) => {
      const value = route.params[key]
      return Array.isArray(value) ? value[0] : value
    }
  })
}

export function useLocation() {
  const route = useRoute()
  const router = useRouter()
  return readonly(reactive({
    get pathname() { return route.path },
    get search() {
      const path = route.fullPath.split('#')[0]
      const queryStart = path.indexOf('?')
      return queryStart === -1 ? '' : path.slice(queryStart)
    },
    get hash() { return route.hash },
    get state() {
      const active = router.currentRoute.value
      return active.path === route.path ? window.history.state?.ragentRouteState ?? null : null
    }
  }))
}

export function useSearchParams() {
  const route = useRoute()
  const router = useRouter()
  function currentSearch() {
    return new URLSearchParams(route.fullPath.split('#')[0].split('?').slice(1).join('?'))
  }
  const searchParams = new Proxy(new URLSearchParams(), {
    get: (_, key) => {
      const current = currentSearch()
      const value = Reflect.get(current, key)
      return typeof value === 'function' ? value.bind(current) : value
    }
  })
  const setSearchParams = (params: URLSearchParams | Record<string, string>, options?: { replace?: boolean }) => {
    const query = new URLSearchParams(params).toString()
    const target = route.path + (query ? '?' + query : '') + route.hash
    return options?.replace ? router.replace(target) : router.push(target)
  }
  return [searchParams, setSearchParams] as const
}
