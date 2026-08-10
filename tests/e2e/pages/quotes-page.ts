import type { Page } from '@playwright/test'
import type { E2ERunContext } from '@/tests/e2e/fixtures/run-context'

export class QuotesPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto('/quotes', { waitUntil: 'domcontentloaded' })
  }

  async openManualMode() {
    await this.page.getByTestId('quote-mode-manual').click()
  }

  async fillRequiredManualFields(ctx: E2ERunContext) {
    await this.page.getByLabel('Nombre del cliente *').fill(`E2E Manual ${ctx.runId}`)
    await this.page.getByLabel('Cedula *').fill(`10${ctx.runId.replace(/\D/g, '').slice(0, 6)}`)
    await this.page.getByLabel('Vendedor *').fill('E2E Seller')
    await this.page.getByLabel('IMEI *').fill('123456789012345')
    await this.page.getByLabel('Observaciones').fill(`${ctx.quoteTag} manual flow`)
  }

  async save() {
    await this.page.getByTestId('quote-save-button').click()
  }

  async hasSaveSuccess() {
    return this.page.getByTestId('quote-save-feedback').isVisible()
  }
}
