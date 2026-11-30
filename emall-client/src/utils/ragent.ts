export function getRagentOrigin(): string {
  const configuredOrigin = import.meta.env.VITE_RAGENT_ORIGIN?.trim()
  if (configuredOrigin) return configuredOrigin

  const origin = new URL(window.location.origin)
  origin.port = '5175'
  return origin.origin
}
