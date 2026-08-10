import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const projectRoot = path.resolve(__dirname, '..')

function readProjectFile(relativePath: string): string {
  return fs.readFileSync(path.join(projectRoot, relativePath), 'utf8')
}

describe('P4 UX hardening: recent quotations responsive and reusable', () => {
  it('expone un componente dedicated recent-quotations con tabla desktop y cards mobile', () => {
    const source = readProjectFile('components/quotes/recent-quotations.tsx')

    expect(source).toContain('export function RecentQuotations')
    expect(source).toContain('md:hidden')
    expect(source).toContain('hidden md:block')
    expect(source).toContain('Sin cotizaciones registradas')
    expect(source).toContain('Imprimir')
  })

  it('usa RecentQuotations desde app/quotes/page.tsx para evitar markup duplicado', () => {
    const source = readProjectFile('app/quotes/page.tsx')

    expect(source).toContain("import { RecentQuotations } from '@/components/quotes/recent-quotations'")
    expect(source).toContain('<RecentQuotations recent={recent ?? []} onPrint={printRow} />')
    expect(source).not.toContain('<Table>')
    expect(source).not.toContain('<TableHeader>')
  })
})
