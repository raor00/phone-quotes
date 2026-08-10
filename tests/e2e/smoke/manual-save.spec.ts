import { test, expect } from '@playwright/test'
import { parseE2EEnv, resolveRunContext } from '@/tests/e2e/fixtures/env'
import { QuotesPage } from '@/tests/e2e/pages/quotes-page'

test('flujo manual permite guardar cotización namespaced', async ({ page }) => {
  const env = parseE2EEnv(process.env)
  const context = resolveRunContext(env)
  const quotes = new QuotesPage(page)

  await quotes.goto()
  await quotes.openManualMode()
  await quotes.fillRequiredManualFields(context)
  await quotes.save()

  expect(await quotes.hasSaveSuccess()).toBeTruthy()
})
