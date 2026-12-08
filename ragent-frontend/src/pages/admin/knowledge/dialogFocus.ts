export function clearFocusOnDialogClose(event: Event) {
  event.preventDefault()
  requestAnimationFrame(() => (document.activeElement as HTMLElement | null)?.blur())
}
