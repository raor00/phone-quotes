import { createE2ERunContext, createRunId } from '@/tests/e2e/fixtures/run-context'

export type E2ETarget = 'staging' | 'local'

export type ParsedE2EEnv = {
  target: E2ETarget
  baseUrl: string
  operatorEmail: string
  operatorPassword: string
  expectedStoreId: string
  supabaseUrl: string
  supabaseAnonKey: string
  supabaseServiceRoleKey: string | null
}

function required(value: string | undefined, key: string): string {
  const trimmed = value?.trim()
  if (!trimmed) {
    throw new Error(`Missing required env: ${key}`)
  }
  return trimmed
}

export function parseE2EEnv(env: Record<string, string | undefined> = process.env): ParsedE2EEnv {
  const targetRaw = (env.E2E_TARGET || 'staging').trim()
  if (targetRaw !== 'staging' && targetRaw !== 'local') {
    throw new Error('E2E_TARGET must be one of: staging | local')
  }

  const target = targetRaw as E2ETarget
  const baseUrl = required(env.PLAYWRIGHT_BASE_URL, 'PLAYWRIGHT_BASE_URL')
  const operatorEmail = required(env.E2E_OPERATOR_EMAIL, 'E2E_OPERATOR_EMAIL')
  const operatorPassword = required(env.E2E_OPERATOR_PASSWORD, 'E2E_OPERATOR_PASSWORD')
  const expectedStoreId = required(env.E2E_EXPECTED_STORE_ID, 'E2E_EXPECTED_STORE_ID')
  const supabaseUrl = required(env.NEXT_PUBLIC_SUPABASE_URL, 'NEXT_PUBLIC_SUPABASE_URL')
  const supabaseAnonKey = required(env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'NEXT_PUBLIC_SUPABASE_ANON_KEY')
  const supabaseServiceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null

  return {
    target,
    baseUrl,
    operatorEmail,
    operatorPassword,
    expectedStoreId,
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceRoleKey,
  }
}

export function resolveRunContext(env: ParsedE2EEnv, runId = createRunId()) {
  return createE2ERunContext(runId, env.expectedStoreId)
}

export { createE2ERunContext }
