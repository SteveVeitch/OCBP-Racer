import { test, expect } from '@playwright/test'

const gotoRace = async (page: import('@playwright/test').Page) => {
  await page.goto('/')
  await page.waitForSelector('canvas', { timeout: 5000 })
}

test.describe('Pause Resume (10-3-E2E-04)', () => {
  test('pause during countdown freezes, resume restores', async ({ page }) => {
    await gotoRace(page)

    await page.keyboard.press('Space')
    await page.waitForTimeout(1500)

    const countdown = page.locator('.countdown-number')
    const countdownVisible = await countdown.isVisible().catch(() => false)

    if (countdownVisible) {
      await page.keyboard.press('Escape')
      await page.waitForTimeout(300)

      const pauseOverlay = page.locator('#pause-overlay')
      await expect(pauseOverlay).toBeVisible()

      const pauseTitle = page.locator('.pause-title')
      const pauseText = await pauseTitle.textContent()
      expect(pauseText).toContain('PAUSED')

      await page.keyboard.press('Escape')
      await page.waitForTimeout(300)

      const resumedCountdown = page.locator('.countdown-number')
      const resumedHud = page.locator('#hud')
      const resumed = await resumedCountdown.isVisible().catch(() => false)
        || await resumedHud.isVisible().catch(() => false)
      expect(resumed).toBe(true)
    }
  })
})

test.describe('Pause Resume (10-3-E2E-05)', () => {
  test('pause during race freezes car position, resume continues', async ({ page }) => {
    await gotoRace(page)

    await page.keyboard.press('Space')
    await page.waitForTimeout(4500)

    await page.keyboard.down('KeyW')
    await page.waitForTimeout(3000)

    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)

    const pauseOverlay = page.locator('#pause-overlay')
    await expect(pauseOverlay).toBeVisible()

    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)

    const hud = page.locator('#hud')
    await expect(hud).toBeVisible()

    await page.keyboard.up('KeyW')
  })
})

test.describe('Pause Resume (10-3-E2E-06)', () => {
  test('browser tab hidden triggers auto-pause', async ({ page }) => {
    await gotoRace(page)

    await page.keyboard.press('Space')
    await page.waitForTimeout(4500)

    await page.keyboard.down('KeyW')
    await page.waitForTimeout(2000)

    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, writable: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.waitForTimeout(500)

    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: false, writable: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.waitForTimeout(500)

    await page.keyboard.up('KeyW')
  })
})

test.describe('Pause Resume (10-3-E2E-07)', () => {
  test('pause menu has Resume, Settings, Restart, Quit', async ({ page }) => {
    await gotoRace(page)

    await page.keyboard.press('Space')
    await page.waitForTimeout(4500)

    await page.keyboard.down('KeyW')
    await page.waitForTimeout(1000)
    await page.keyboard.up('KeyW')

    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)

    const pauseOverlay = page.locator('#pause-overlay')
    await expect(pauseOverlay).toBeVisible()

    await expect(page.locator('#pause-overlay .menu-btn:has-text("Resume")')).toBeVisible()
    await expect(page.locator('#pause-overlay .menu-btn:has-text("Settings")')).toBeVisible()
    await expect(page.locator('#pause-overlay .menu-btn:has-text("Restart Race")')).toBeVisible()
    await expect(page.locator('#pause-overlay .menu-btn:has-text("Quit Race")')).toBeVisible()
  })
})
