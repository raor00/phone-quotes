import { test, expect } from '@playwright/test'

test.describe('auth guard smoke', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('rechaza requests protegidos sin sesión válida', async ({ page, request }) => {
    await page.goto('/quotes', { waitUntil: 'domcontentloaded' })

    const response = await request.post('/api/quotations', {
      data: {
        fecha: '2026-01-01',
      },
    })

    expect(response.status()).toBeGreaterThanOrEqual(401)
  })
})
