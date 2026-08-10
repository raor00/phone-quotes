import { test, expect } from '@playwright/test'
import { SocialPage } from '@/tests/e2e/pages/social-page'
import { QuotesPage } from '@/tests/e2e/pages/quotes-page'
import { parseE2EEnv, resolveRunContext } from '@/tests/e2e/fixtures/env'

test('social parse permite revisar y guardar cotización', async ({ page }) => {
  const env = parseE2EEnv(process.env)
  const context = resolveRunContext(env)
  const social = new SocialPage(page)
  const quotes = new QuotesPage(page)

  await quotes.goto()
  await social.openSocialMode()
  await social.analyze(`iPhone 13 128gb bateria 88 face id funcional ${context.quoteTag}`)
  await quotes.openManualMode()
  await quotes.fillRequiredManualFields(context)
  await quotes.save()

  expect(await quotes.hasSaveSuccess()).toBeTruthy()
})
