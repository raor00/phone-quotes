import type { Page } from '@playwright/test'

export class WizardPage {
  constructor(private readonly page: Page) {}

  async openWizardMode() {
    await this.page.getByTestId('quote-mode-wizard').click()
  }

  async applyWizard() {
    await this.page.getByTestId('wizard-apply-button').click()
  }
}
