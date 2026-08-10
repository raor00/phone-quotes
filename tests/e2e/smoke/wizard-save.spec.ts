import { test, expect } from '@playwright/test'
import { WizardPage } from '@/tests/e2e/pages/wizard-page'
import { QuotesPage } from '@/tests/e2e/pages/quotes-page'
import { parseE2EEnv, resolveRunContext } from '@/tests/e2e/fixtures/env'

test('wizard aplica datos al formulario y guarda', async ({ page }) => {
  const env = parseE2EEnv(process.env)
  const context = resolveRunContext(env)
  const wizard = new WizardPage(page)
  const quotes = new QuotesPage(page)

  await quotes.goto()
  await wizard.openWizardMode()
  await wizard.applyWizard()
  await quotes.fillRequiredManualFields(context)
  await quotes.save()

  expect(await quotes.hasSaveSuccess()).toBeTruthy()
})
