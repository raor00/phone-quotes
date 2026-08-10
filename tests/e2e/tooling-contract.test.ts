import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const projectRoot = path.resolve(__dirname, '..', '..')

function readProjectFile(relativePath: string): string {
  return fs.readFileSync(path.join(projectRoot, relativePath), 'utf8')
}

describe('e2e tooling contract', () => {
  it('agrega scripts y dependencias para playwright', () => {
    const packageJsonRaw = readProjectFile('package.json')
    const packageJson = JSON.parse(packageJsonRaw) as {
      scripts?: Record<string, string>
      devDependencies?: Record<string, string>
    }

    expect(packageJson.scripts?.e2e).toContain('playwright test')
    expect(packageJson.scripts?.['e2e:staging']).toContain('--project=staging')
    expect(packageJson.scripts?.['e2e:local']).toContain('--project=local')
    expect(packageJson.scripts?.['e2e:cleanup']).toContain('tests/e2e/fixtures/cleanup.ts')
    expect(packageJson.devDependencies?.['@playwright/test']).toBeDefined()
  })

  it('define playwright config con auth setup y proyectos local/staging', () => {
    const source = readProjectFile('playwright.config.ts')

    expect(source).toContain("name: 'auth.setup'")
    expect(source).toContain("name: 'local'")
    expect(source).toContain("name: 'staging'")
    expect(source).toContain('storageState')
    expect(source).toContain('baseURL')
  })

  it('ignora artefactos temporales de playwright', () => {
    const source = readProjectFile('.gitignore')

    expect(source).toContain('playwright/.auth/')
    expect(source).toContain('playwright-report/')
    expect(source).toContain('test-results/')
  })
})
