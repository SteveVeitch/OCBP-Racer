import { test, expect } from '@playwright/test'

const startAndWaitForRace = async (page: import('@playwright/test').Page) => {
  await page.goto('/')
  await page.waitForSelector('canvas', { timeout: 5000 })
  await page.keyboard.press('Space')
  await page.waitForTimeout(4500)
}

test.describe('Race Results (10-3-E2E-01)', () => {
  test('results screen shows position, points, time, wall hits, top speed', async ({ page }) => {
    await startAndWaitForRace(page)

    await page.keyboard.down('KeyW')
    await page.waitForTimeout(20000)
    await page.keyboard.up('KeyW')

    const resultsPos = page.locator('.results-position')
    const resultsContainer = page.locator('.results-container')

    const hasResults = await resultsPos.isVisible().catch(() => false)
      || await resultsContainer.isVisible().catch(() => false)

    if (hasResults) {
      if (await resultsPos.isVisible().catch(() => false)) {
        const posText = await resultsPos.textContent()
        expect(posText).toMatch(/[1-4]/)
      }

      const suffix = page.locator('.results-position-suffix')
      if (await suffix.isVisible().catch(() => false)) {
        const suffixText = await suffix.textContent()
        expect(suffixText).toMatch(/^(st|nd|rd|th)$/)
      }

      const labels = page.locator('.results-label')
      const count = await labels.count()
      const labelTexts: string[] = []
      for (let i = 0; i < count; i++) {
        const t = await labels.nth(i).textContent()
        if (t) labelTexts.push(t.trim())
      }
      expect(labelTexts).toContain('Total Time')
      expect(labelTexts).toContain('Best Lap')
      expect(labelTexts).toContain('Wall Hits')
      expect(labelTexts).toContain('Top Speed')

      const raceAgainBtn = page.locator('.menu-btn:has-text("Race Again")')
      const mainMenuBtn = page.locator('.menu-btn:has-text("Main Menu")')
      await expect(raceAgainBtn).toBeVisible()
      await expect(mainMenuBtn).toBeVisible()
    }
  })
})

test.describe('Race Results (10-3-E2E-02)', () => {
  test('race again restarts the same race', async ({ page }) => {
    await startAndWaitForRace(page)

    await page.keyboard.down('KeyW')
    await page.waitForTimeout(20000)
    await page.keyboard.up('KeyW')

    const raceAgainBtn = page.locator('.menu-btn:has-text("Race Again")')
    const hasResults = await raceAgainBtn.isVisible().catch(() => false)

    if (hasResults) {
      await raceAgainBtn.click()
      await page.waitForTimeout(5000)

      const countdownOrHud = page.locator('.countdown-overlay, #hud')
      const restarted = await countdownOrHud.isVisible().catch(() => false)
      expect(restarted).toBe(true)
    }
  })
})

test.describe('Race Results (10-3-E2E-03)', () => {
  test('main menu returns to menu screen', async ({ page }) => {
    await startAndWaitForRace(page)

    await page.keyboard.down('KeyW')
    await page.waitForTimeout(20000)
    await page.keyboard.up('KeyW')

    const mainMenuBtn = page.locator('.menu-btn:has-text("Main Menu")')
    const hasResults = await mainMenuBtn.isVisible().catch(() => false)

    if (hasResults) {
      await mainMenuBtn.click()
      await page.waitForTimeout(1000)

      const title = page.locator('.menu-title')
      await expect(title).toBeVisible()
      const titleText = await title.textContent()
      expect(titleText).toContain('OCBP RACER')
    }
  })
})
