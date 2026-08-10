import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const projectRoot = path.resolve(__dirname, '..')

function readProjectFile(relativePath: string): string {
  return fs.readFileSync(path.join(projectRoot, relativePath), 'utf8')
}

describe('P4 UX hardening: mode switcher visible and resilient', () => {
  it('expone un mode switcher dedicado con helper text y estado activo claro', () => {
    const source = readProjectFile('components/quotes/mode-switcher.tsx')

    expect(source).toContain("export type QuotationMode = 'manual' | 'social' | 'wizard'")
    expect(source).toContain('Wizard dinámico')
    expect(source).toContain('Formulario manual')
    expect(source).toContain('Pegar formulario de redes')
    expect(source).toContain('aria-pressed={active}')
    expect(source).toContain('Modo activo')
  })

  it('usa el mode switcher en app/quotes/page.tsx con lock durante operaciones críticas', () => {
    const source = readProjectFile('app/quotes/page.tsx')

    expect(source).toContain("import { ModeSwitcher, type QuotationMode } from '@/components/quotes/mode-switcher'")
    expect(source).toContain('const modeSwitchLocked = loadingSave || socialLoading')
    expect(source).toContain('<ModeSwitcher')
    expect(source).toContain('disabled={modeSwitchLocked}')
    expect(source).toContain("stickyClassName='md:static md:top-auto sticky top-2 z-20'")
  })
})
