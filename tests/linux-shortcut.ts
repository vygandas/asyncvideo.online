import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { _electron as electron, type ElectronApplication } from 'playwright'
import test from 'node:test'

const checkWindow = async (app: ElectronApplication, isVisible: boolean) => {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (
      (await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isVisible())) ===
      isVisible
    )
      return
    await delay(50)
  }
  assert.fail(isVisible ? 'Launcher failed to show the window' : 'Close failed to hide the window')
}

test('Linux tray, shortcut collisions and saved launcher', { timeout: 50000 }, async (t) => {
  if (!process.env.XAUTHORITY?.includes('xvfb-run.')) throw Error('Use an isolated Xvfb display')
  const folder = await mkdtemp(join(tmpdir(), 'av-launcher-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  await mkdir('test-results', { recursive: true })
  const executablePath = resolve(
    process.env.LINUX_RECORDER || 'apps/desktop/dist/linux-unpacked/asyncvideo',
  )
  for (const isFirstLaunch of [true, false]) {
    const app = await electron.launch({
      executablePath,
      args: ['--user-data-dir=' + folder, '--ozone-platform=x11', '--disable-gpu'],
      timeout: 15000,
    })
    try {
      const page = await app.firstWindow()
      page.setDefaultTimeout(5000)
      const errorList: string[] = []
      page.on('pageerror', (error) => errorList.push(error.message))
      page.on('console', (entry) => {
        if (['warning', 'error'].includes(entry.type())) errorList.push(entry.text())
      })
      const preferences = page.getByRole('button', { name: 'Preferences' })
      const key = page.getByLabel('Show recorder')
      const save = page.getByRole('button', { name: 'Save settings' })
      await preferences.click()
      if (isFirstLaunch) {
        assert.equal(await key.inputValue(), 'Ctrl + Shift + Space')
        await key.press('Control+Shift+P')
        await save.click()
        await page.getByRole('alert').waitFor()
        assert.ok(
          await app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('Control+Shift+Space')),
        )
        await key.press('Control+Alt+V')
        await page.screenshot({ path: 'test-results/preferences.png' })
        await save.click()
        await page.getByRole('dialog').waitFor({ state: 'hidden' })
        assert.equal(
          await app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('Control+Shift+Space')),
          false,
        )
      }
      if (!isFirstLaunch) {
        assert.equal(await key.inputValue(), 'Ctrl + Alt + V')
        await page.getByRole('button', { name: 'Close', exact: true }).click()
      }
      assert.ok(await app.evaluate(({ globalShortcut }) => globalShortcut.isRegistered('Control+Alt+V')))
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
      await checkWindow(app, false)
      execFileSync('xdotool', ['key', 'ctrl+alt+v'])
      await checkWindow(app, true)
      assert.deepEqual(errorList, [])
    } finally {
      await app.close()
    }
  }
})
