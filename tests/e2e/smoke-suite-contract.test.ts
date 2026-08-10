import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const projectRoot = path.resolve(__dirname, '..', '..')

function readProjectFile(relativePath: string): string {
  return fs.readFileSync(path.join(projectRoot, relativePath), 'utf8')
}

describe('e2e smoke suite contract', () => {
  it('mantiene cinco smoke specs críticas', () => {
    const specs = [
      'tests/e2e/smoke/auth-guard.spec.ts',
      'tests/e2e/smoke/manual-save.spec.ts',
      'tests/e2e/smoke/wizard-save.spec.ts',
      'tests/e2e/smoke/social-save.spec.ts',
      'tests/e2e/smoke/store-scope.spec.ts',
    ]

    for (const specPath of specs) {
      expect(fs.existsSync(path.join(projectRoot, specPath))).toBe(true)
      expect(readProjectFile(specPath)).toContain('test(')
    }
  })
})
