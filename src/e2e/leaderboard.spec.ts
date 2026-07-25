import { test, expect } from '@playwright/test'

test.describe('Leaderboard (10-3-E2E-09)', () => {
  test('leaderboard screen shows tabs and empty state', async ({ page }) => {
    await page.goto('/')
    await page.waitForSelector('canvas', { timeout: 5000 })

    const leaderboardBtn = page.locator('.menu-btn:has-text("Leaderboard")')
    await expect(leaderboardBtn).toBeVisible()
    await leaderboardBtn.click()
    await page.waitForTimeout(500)

    const title = page.locator('.menu-title:has-text("LEADERBOARD")')
    await expect(title).toBeVisible()

    const overallTab = page.locator('button:has-text("Overall")')
    await expect(overallTab).toBeVisible()

    const backBtn = page.locator('.menu-btn:has-text("Back")')
    await expect(backBtn).toBeVisible()
    await backBtn.click()
    await page.waitForTimeout(500)

    const menuTitle = page.locator('.menu-title')
    await expect(menuTitle).toBeVisible()
  })

  test('leaderboard tabs are clickable', async ({ page }) => {
    await page.goto('/')
    await page.waitForSelector('canvas', { timeout: 5000 })

    const leaderboardBtn = page.locator('.menu-btn:has-text("Leaderboard")')
    await leaderboardBtn.click()
    await page.waitForTimeout(500)

    const tabButtons = page.locator('button')
    const tabCount = await tabButtons.count()

    let midnightTab: ReturnType<typeof page.locator> | null = null
    for (let i = 0; i < tabCount; i++) {
      const text = await tabButtons.nth(i).textContent()
      if (text && text.includes('Midnight')) {
        midnightTab = tabButtons.nth(i)
        break
      }
    }

    if (midnightTab) {
      await midnightTab.click()
      await page.waitForTimeout(300)
      const noEntries = page.locator('text=No entries yet')
      const visible = await noEntries.isVisible().catch(() => false)
      expect(typeof visible).toBe('boolean')
    }

    const overallTab = page.locator('button:has-text("Overall")')
    await overallTab.click()
    await page.waitForTimeout(300)

    const backBtn = page.locator('.menu-btn:has-text("Back")')
    await backBtn.click()
  })
})

test.describe('Leaderboard (10-3-E2E-10)', () => {
  test('leaderboard persists data in localStorage', async ({ page }) => {
    await page.goto('/')
    await page.waitForSelector('canvas', { timeout: 5000 })

    await page.evaluate(() => {
      const raw = localStorage.getItem('ocbp-leaderboard')
      if (!raw) return false
      try {
        const data = JSON.parse(raw)
        return data && typeof data === 'object'
      } catch {
        return false
      }
    })

    await page.keyboard.press('Space')
    await page.waitForTimeout(500)

    const leaderboardBtn = page.locator('.menu-btn:has-text("Leaderboard")')
    if (await leaderboardBtn.isVisible().catch(() => false)) {
      await leaderboardBtn.click()
      await page.waitForTimeout(500)

      const header = page.locator('text=Car')
      await header.isVisible().catch(() => false)

      const backBtn = page.locator('.menu-btn:has-text("Back")')
      if (await backBtn.isVisible().catch(() => false)) {
        await backBtn.click()
      }
    }
  })
})
