import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const projectRoot = path.resolve(__dirname, '..', '..')

function readProjectFile(relativePath: string): string {
  return fs.readFileSync(path.join(projectRoot, relativePath), 'utf8')
}

describe('e2e selectors and page objects', () => {
  it('expone data-testid mínimos en componentes de cotizaciones', () => {
    expect(readProjectFile('components/quotes/mode-switcher.tsx')).toContain('data-testid')
    expect(readProjectFile('components/quotes/recent-quotations.tsx')).toContain('data-testid')
    expect(readProjectFile('components/erp/quotation-wizard.tsx')).toContain('data-testid')
    expect(readProjectFile('app/quotes/page.tsx')).toContain('data-testid')
  })

  it('crea page objects para quotes, wizard y social', () => {
    const quotesPageSource = readProjectFile('tests/e2e/pages/quotes-page.ts')
    const wizardPageSource = readProjectFile('tests/e2e/pages/wizard-page.ts')
    const socialPageSource = readProjectFile('tests/e2e/pages/social-page.ts')

    expect(quotesPageSource).toContain('export class QuotesPage')
    expect(wizardPageSource).toContain('export class WizardPage')
    expect(socialPageSource).toContain('export class SocialPage')
  })
})
