import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

interface TrayItem {
  label?: string
  click?: () => void
}

const { trayMenu } = createRequire(import.meta.url)('../apps/desktop/src/tray-menu.cjs')

test('tray shows available commands and sends the correct recording actions', () => {
  const commandList: string[] = []
  const actions = {
    show: () => commandList.push('show'),
    send: (command: string) => commandList.push(command),
    quit: () => commandList.push('quit'),
  }
  const commandMenu = (state: string) => {
    const itemList: TrayItem[] = trayMenu(state, '', actions).itemList
    return new Map(itemList.filter((item) => item.click).map((item) => [item.label, item.click]))
  }
  const idle = commandMenu('idle')
  const recording = commandMenu('recording')
  const paused = commandMenu('paused')
  assert.deepEqual([...idle.keys()], ['Show recorder', 'Quit Asyncvideo'])
  assert.deepEqual(
    [...recording.keys()],
    ['Show recorder', 'Pause', 'Stop and share', 'Quit Asyncvideo'],
  )
  assert.deepEqual([...paused.keys()], ['Show recorder', 'Resume', 'Stop and share', 'Quit Asyncvideo'])
  idle.get('Show recorder')?.()
  recording.get('Pause')?.()
  paused.get('Resume')?.()
  recording.get('Stop and share')?.()
  idle.get('Quit Asyncvideo')?.()
  assert.deepEqual(commandList, ['show', 'pause', 'pause', 'stop', 'quit'])
})
