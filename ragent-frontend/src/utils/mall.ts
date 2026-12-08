export function getMallOrigin(): string {
  const configuredOrigin = import.meta.env.VITE_MALL_ORIGIN?.trim()
  if (configuredOrigin) return configuredOrigin

  const origin = new URL(window.location.origin)
  origin.port = '5173'
  return origin.origin
}
