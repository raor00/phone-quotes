import { test, expect } from '@playwright/test'
import { parseE2EEnv } from '@/tests/e2e/fixtures/env'

test('la lista reciente mantiene scope de tienda asignada', async ({ page }) => {
  const env = parseE2EEnv(process.env)

  await page.goto('/quotes', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('recent-quotations')).toBeVisible()
  await expect(page.getByTestId('store-scope-indicator')).toContainText(env.expectedStoreId)
})
