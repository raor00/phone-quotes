import type { Page } from '@playwright/test'

export class SocialPage {
  constructor(private readonly page: Page) {}

  async openSocialMode() {
    await this.page.getByTestId('quote-mode-social').click()
  }

  async analyze(text: string) {
    await this.page.getByTestId('social-form-text').fill(text)
    await this.page.getByTestId('social-analyze-button').click()
  }
}
