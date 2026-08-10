import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const projectRoot = path.resolve(__dirname, '..')

function readProjectFile(relativePath: string): string {
  return fs.readFileSync(path.join(projectRoot, relativePath), 'utf8')
}

describe('deployment readiness baseline', () => {
  it('usa lint basado en ESLint CLI para Next 16+', () => {
    const packageJsonRaw = readProjectFile('package.json')
    const packageJson = JSON.parse(packageJsonRaw) as { scripts?: Record<string, string> }
    const lintScript = packageJson.scripts?.lint

    expect(lintScript).toBeDefined()
    expect(lintScript).toContain('eslint')
    expect(lintScript).not.toContain('next lint')
  })

  it('fuerza cero warnings en lint para gate consistente de CI', () => {
    const packageJsonRaw = readProjectFile('package.json')
    const packageJson = JSON.parse(packageJsonRaw) as { scripts?: Record<string, string> }

    expect(packageJson.scripts?.lint).toContain('--max-warnings=0')
  })

  it('expone artefactos mínimos de setup para despliegue', () => {
    const envExamplePath = path.join(projectRoot, '.env.example')
    const agentDocPath = path.join(projectRoot, 'docs/agent-configuration.md')

    expect(fs.existsSync(envExamplePath)).toBe(true)
    expect(fs.existsSync(agentDocPath)).toBe(true)

    const envExample = fs.readFileSync(envExamplePath, 'utf8')
    expect(envExample).toContain('NEXT_PUBLIC_SUPABASE_URL=')
    expect(envExample).toContain('NEXT_PUBLIC_SUPABASE_ANON_KEY=')

    const agentDoc = fs.readFileSync(agentDocPath, 'utf8')
    expect(agentDoc).toContain('supabase/migrations/20260420_init_schema.sql')
    expect(agentDoc).toContain('npm run lint')
  })

  it('documenta setup mínimo en README alineado a migración actual', () => {
    const readme = readProjectFile('README.md')

    expect(readme).toContain('.env.example')
    expect(readme).toContain('supabase/migrations/20260420_init_schema.sql')
  })

  it('activa strict TypeScript real con exact optional y lo documenta', () => {
    const tsconfigRaw = readProjectFile('tsconfig.json')
    const tsconfig = JSON.parse(tsconfigRaw) as {
      compilerOptions?: Record<string, unknown>
    }

    const docs = readProjectFile('docs/agent-configuration.md')

    expect(tsconfig.compilerOptions?.strict).toBe(true)
    expect(tsconfig.compilerOptions?.allowJs).toBe(false)
    expect(tsconfig.compilerOptions?.noUncheckedIndexedAccess).toBe(true)
    expect(tsconfig.compilerOptions?.exactOptionalPropertyTypes).toBe(true)
    expect(tsconfig.compilerOptions?.useUnknownInCatchVariables).toBe(true)
    expect(docs).toContain('exactOptionalPropertyTypes')
    expect(docs).toContain('TypeScript hardening status')
  })

  it('define headers de seguridad y CSP en vercel.json', () => {
    const vercelRaw = readProjectFile('vercel.json')
    const vercel = JSON.parse(vercelRaw) as {
      headers?: Array<{
        source: string
        headers: Array<{ key: string; value: string }>
      }>
    }

    const rootHeaders = vercel.headers?.find((entry) => entry.source === '/(.*)')
    expect(rootHeaders).toBeDefined()

    const asMap = new Map(rootHeaders?.headers.map((header) => [header.key, header.value]))

    expect(asMap.get('Strict-Transport-Security')).toContain('max-age=63072000')
    expect(asMap.get('X-Frame-Options')).toBe('DENY')
    expect(asMap.get('X-Content-Type-Options')).toBe('nosniff')
    expect(asMap.get('Content-Security-Policy')).toContain("default-src 'self'")
    expect(asMap.get('Content-Security-Policy')).toContain("upgrade-insecure-requests")
  })
})
