import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const projectRoot = path.resolve(__dirname, '..', '..')

function readProjectFile(relativePath: string): string {
  return fs.readFileSync(path.join(projectRoot, relativePath), 'utf8')
}

describe('e2e docs contract', () => {
  it('documenta precondiciones y comandos de ejecución E2E', () => {
    const readme = readProjectFile('README.md')
    const docs = readProjectFile('docs/agent-configuration.md')

    expect(readme).toContain('npm run e2e:staging')
    expect(readme).toContain('E2E_OPERATOR_EMAIL')
    expect(readme).toContain('SUPABASE_SERVICE_ROLE_KEY')

    expect(docs).toContain('E2E_TARGET')
    expect(docs).toContain('playwright/.auth/operator.json')
    expect(docs).toContain('npm run e2e:cleanup')
  })
})
