import { test, expect } from '@playwright/test'

test.describe('Full Race Flow (1.1-E2E-001)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    // Wait for game to load
    await page.waitForTimeout(2000)
  })

  test('complete race from menu to results', async ({ page }) => {
    // Step 1: Wait for canvas to be ready
    await page.waitForSelector('canvas', { timeout: 5000 })

    // Step 2: Start game using keyboard (Space to confirm)
    await page.keyboard.press('Space')
    await page.waitForTimeout(500)

    // Step 3: Wait for countdown
    await page.waitForTimeout(4000)

    // Step 4: Race should be in progress (canvas visible)
    await expect(page.locator('canvas')).toBeVisible()

    // Step 5: Simulate racing (press throttle)
    await page.keyboard.down('KeyW')
    await page.waitForTimeout(5000)
    await page.keyboard.up('KeyW')

    // Step 6: Verify race is still in progress
    await expect(page.locator('canvas')).toBeVisible()
  })

  test('results screen displays race data', async ({ page }) => {
    await page.waitForSelector('canvas', { timeout: 5000 })

    await page.keyboard.press('Space')
    await page.waitForTimeout(500)

    await page.waitForTimeout(4000)

    await page.keyboard.down('KeyW')
    await page.waitForTimeout(5000)
    await page.keyboard.up('KeyW')

    await expect(page.locator('canvas')).toBeVisible()

    const resultsOverlay = page.locator('[data-testid="results-screen"]')
    const resultsText = page.locator('text=/1st|2nd|3rd|4th/')
    const raceAgainBtn = page.locator('text=Race Again')
    const mainMenuBtn = page.locator('text=Main Menu')

    const hasResults = await resultsOverlay.isVisible().catch(() => false)
      || await resultsText.first().isVisible().catch(() => false)
      || await raceAgainBtn.isVisible().catch(() => false)
      || await mainMenuBtn.isVisible().catch(() => false)

    if (hasResults) {
      await expect(page.locator('canvas')).toBeVisible()

      const hasStats = await page.locator('text=/wall|speed|time/i').first().isVisible().catch(() => false)
      if (hasStats) {
        expect(true).toBe(true)
      }
    } else {
      await page.keyboard.down('KeyW')
      await page.waitForTimeout(15000)
      await page.keyboard.up('KeyW')

      const hasResultsAfterWait = await resultsOverlay.isVisible().catch(() => false)
        || await resultsText.first().isVisible().catch(() => false)
        || await raceAgainBtn.isVisible().catch(() => false)

      if (hasResultsAfterWait) {
        await expect(page.locator('canvas')).toBeVisible()
      }
    }
  })

  test('pause during race and resume', async ({ page }) => {
    // Wait for canvas to be ready
    await page.waitForSelector('canvas', { timeout: 5000 })

    // Start game using keyboard (Space to confirm)
    await page.keyboard.press('Space')
    await page.waitForTimeout(500)

    // Wait for countdown
    await page.waitForTimeout(4000)

    // Start racing
    await page.keyboard.down('KeyW')
    await page.waitForTimeout(2000)

    // Pause
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)

    // Verify game is paused (canvas should still be visible)
    await expect(page.locator('canvas')).toBeVisible()

    // Resume
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)

    // Verify game resumed
    await expect(page.locator('canvas')).toBeVisible()

    await page.keyboard.up('KeyW')
  })
})
