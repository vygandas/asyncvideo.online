import type { KeyboardEvent } from 'react'
export const formatShortcut = (value: string) =>
  value
    .replace('CommandOrControl', navigator.platform.startsWith('Mac') ? '⌘' : 'Ctrl')
    .split('+')
    .join(' + ')
export const readShortcut = (event: KeyboardEvent) => {
  const key = event.key === ' ' ? 'Space' : event.key.toUpperCase()
  if (!/^(Space|[A-Z0-9]|F(?:[1-9]|1[0-2]))$/.test(key)) return
  const isPrimary = navigator.platform.startsWith('Mac') ? event.metaKey : event.ctrlKey
  if (!isPrimary && !event.altKey) return
  return [isPrimary && 'CommandOrControl', event.altKey && 'Alt', event.shiftKey && 'Shift', key]
    .filter(Boolean)
    .join('+')
}
