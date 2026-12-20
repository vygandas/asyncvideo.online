const defaultShortcut = 'CommandOrControl+Shift+Space'
const recordingKeys = { pause: 'CommandOrControl+Shift+P', stop: 'CommandOrControl+Shift+S' }
const isValidShortcut = (value) =>
  typeof value === 'string' &&
  (value === '' ||
    (/^(?:CommandOrControl\+(?:Alt\+)?(?:Shift\+)?|Alt\+(?:Shift\+)?)(?:Space|[A-Z0-9]|F(?:[1-9]|1[0-2]))$/.test(
      value,
    ) &&
      !Object.values(recordingKeys).includes(value)))

const createLauncher = (shortcuts, open) => {
  let current = ''
  const replace = (shortcut, commit) => {
    if (!isValidShortcut(shortcut)) throw Error('Choose a different key combination')
    const isChanged = current !== shortcut
    if (isChanged && shortcut && !shortcuts.register(shortcut, open)) throw Error('Shortcut unavailable')
    try {
      commit()
    } catch (error) {
      if (isChanged && shortcut) shortcuts.unregister(shortcut)
      throw error
    }
    if (isChanged && current) shortcuts.unregister(current)
    current = shortcut
  }
  return { replace, isActive: () => Boolean(current) && shortcuts.isRegistered(current) }
}
module.exports = { defaultShortcut, recordingKeys, isValidShortcut, createLauncher }
