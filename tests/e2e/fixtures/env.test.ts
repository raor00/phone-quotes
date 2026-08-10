import { describe, expect, it } from 'vitest'
import { createE2ERunContext, parseE2EEnv } from '@/tests/e2e/fixtures/env'

describe('e2e env contract', () => {
  it('valida target permitido y credenciales requeridas', () => {
    const env = parseE2EEnv({
      E2E_TARGET: 'staging',
      PLAYWRIGHT_BASE_URL: 'https://staging.example.com',
      E2E_OPERATOR_EMAIL: 'seller@example.com',
      E2E_OPERATOR_PASSWORD: 'super-secret',
      E2E_EXPECTED_STORE_ID: 'store-1',
      NEXT_PUBLIC_SUPABASE_URL: 'https://project.supabase.co',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
    })

    expect(env.target).toBe('staging')
    expect(env.baseUrl).toBe('https://staging.example.com')
    expect(env.operatorEmail).toBe('seller@example.com')
  })

  it('rechaza target inválido', () => {
    expect(() => parseE2EEnv({ E2E_TARGET: 'qa' })).toThrow(/E2E_TARGET/)
  })

  it('genera quoteTag namespaced con runId determinístico', () => {
    const context = createE2ERunContext('run-abc123', 'store-55')

    expect(context.runId).toBe('run-abc123')
    expect(context.quoteTag).toBe('[E2E:run-abc123]')
    expect(context.expectedStoreId).toBe('store-55')
  })
})
