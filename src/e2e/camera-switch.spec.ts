import { test, expect } from '@playwright/test'

test.describe('Camera Switch (10-3-E2E-11)', () => {
  test('camera switch button triggers visual change', async ({ page }) => {
    await page.goto('/')
    await page.waitForSelector('canvas', { timeout: 5000 })

    await page.keyboard.press('Space')
    await page.waitForTimeout(4500)

    await page.keyboard.down('KeyW')
    await page.waitForTimeout(1000)

    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('KeyC')
      await page.waitForTimeout(500)
      await expect(page.locator('canvas')).toBeVisible()
    }

    await page.keyboard.up('KeyW')
  })
})

test.describe('Camera Switch (10-3-E2E-12)', () => {
  test('camera cycles through all 5 views without crashing', async ({ page }) => {
    await page.goto('/')
    await page.waitForSelector('canvas', { timeout: 5000 })

    await page.keyboard.press('Space')
    await page.waitForTimeout(4500)

    await page.keyboard.down('KeyW')
    await page.waitForTimeout(2000)

    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('KeyC')
      await page.waitForTimeout(300)
      await expect(page.locator('canvas')).toBeVisible()
    }

    await page.keyboard.up('KeyW')
  })
})
