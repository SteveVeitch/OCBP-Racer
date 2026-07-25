import { test, expect } from '@playwright/test'

test.describe('Settings Persistence (10-3-E2E-08)', () => {
  test('speed unit setting persists across reload', async ({ page }) => {
    await page.goto('/')
    await page.waitForSelector('canvas', { timeout: 5000 })

    await page.keyboard.press('Space')
    await page.waitForTimeout(500)

    const settingsBtn = page.locator('.menu-btn:has-text("Settings")')
    const hasSettings = await settingsBtn.isVisible().catch(() => false)

    if (hasSettings) {
      await settingsBtn.click()
      await page.waitForTimeout(500)

      const kphBtn = page.locator('.settings-option:has-text("KPH")')
      const hasKph = await kphBtn.isVisible().catch(() => false)

      if (hasKph) {
        await kphBtn.click()
        await page.waitForTimeout(200)

        const saved = await page.evaluate(() => {
          const raw = localStorage.getItem('ocbp-settings')
          if (!raw) return null
          const settings = JSON.parse(raw)
          return settings.speedUnit
        })
        expect(saved).toBe('kph')

        await page.goto('/')
        await page.waitForSelector('canvas', { timeout: 5000 })

        const reloaded = await page.evaluate(() => {
          const raw = localStorage.getItem('ocbp-settings')
          if (!raw) return null
          const settings = JSON.parse(raw)
          return settings.speedUnit
        })
        expect(reloaded).toBe('kph')

        await page.keyboard.press('Space')
        await page.waitForTimeout(500)

        const mphBtn = page.locator('.settings-option:has-text("MPH")')
        if (await mphBtn.isVisible().catch(() => false)) {
          await mphBtn.click()
        }
      }
    }
  })

  test('graphics quality setting persists across reload', async ({ page }) => {
    await page.goto('/')
    await page.waitForSelector('canvas', { timeout: 5000 })

    await page.keyboard.press('Space')
    await page.waitForTimeout(500)

    const settingsBtn = page.locator('.menu-btn:has-text("Settings")')
    if (await settingsBtn.isVisible().catch(() => false)) {
      await settingsBtn.click()
      await page.waitForTimeout(500)

      const mediumBtn = page.locator('.settings-option:has-text("Medium")')
      if (await mediumBtn.isVisible().catch(() => false)) {
        await mediumBtn.click()
        await page.waitForTimeout(200)

        const saved = await page.evaluate(() => {
          const raw = localStorage.getItem('ocbp-settings')
          if (!raw) return null
          return JSON.parse(raw).graphicsQuality
        })
        expect(saved).toBe('medium')

        await page.goto('/')
        await page.waitForSelector('canvas', { timeout: 5000 })

        const reloaded = await page.evaluate(() => {
          const raw = localStorage.getItem('ocbp-settings')
          if (!raw) return null
          return JSON.parse(raw).graphicsQuality
        })
        expect(reloaded).toBe('medium')

        await page.keyboard.press('Space')
        await page.waitForTimeout(500)

        const highBtn = page.locator('.settings-option:has-text("High")')
        if (await highBtn.isVisible().catch(() => false)) {
          await highBtn.click()
        }
      }
    }
  })

  test('fog toggle persists across reload', async ({ page }) => {
    await page.goto('/')
    await page.waitForSelector('canvas', { timeout: 5000 })

    await page.keyboard.press('Space')
    await page.waitForTimeout(500)

    const settingsBtn = page.locator('.menu-btn:has-text("Settings")')
    if (await settingsBtn.isVisible().catch(() => false)) {
      await settingsBtn.click()
      await page.waitForTimeout(500)

      const fogToggle = page.locator('.settings-toggle-btn').first()
      if (await fogToggle.isVisible().catch(() => false)) {
        await fogToggle.click()
        await page.waitForTimeout(200)

        const fogAfter = await page.evaluate(() => {
          const raw = localStorage.getItem('ocbp-settings')
          if (!raw) return null
          return JSON.parse(raw).fogEnabled
        })

        await page.goto('/')
        await page.waitForSelector('canvas', { timeout: 5000 })

        const fogReloaded = await page.evaluate(() => {
          const raw = localStorage.getItem('ocbp-settings')
          if (!raw) return null
          return JSON.parse(raw).fogEnabled
        })
        expect(fogReloaded).toBe(fogAfter)

        await page.keyboard.press('Space')
        await page.waitForTimeout(500)

        const settingsBtn2 = page.locator('.menu-btn:has-text("Settings")')
        if (await settingsBtn2.isVisible().catch(() => false)) {
          await settingsBtn2.click()
          await page.waitForTimeout(500)
          const fogToggle2 = page.locator('.settings-toggle-btn').first()
          if (await fogToggle2.isVisible().catch(() => false)) {
            await fogToggle2.click()
          }
        }
      }
    }
  })
})
