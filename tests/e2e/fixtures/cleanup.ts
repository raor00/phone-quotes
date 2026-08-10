import { createClient } from '@supabase/supabase-js'
import { parseE2EEnv } from '@/tests/e2e/fixtures/env'

export type CleanupFilters = {
  observacionesLike: string
  clienteNombreLike: string
}

export function buildCleanupFilters(quoteTag: string): CleanupFilters {
  const match = quoteTag.match(/^\[E2E:([a-zA-Z0-9-]+)]$/)
  if (!match) {
    throw new Error('quoteTag must use format [E2E:<runId>]')
  }

  const runId = match[1]
  return {
    observacionesLike: `${quoteTag}%`,
    clienteNombreLike: `E2E % ${runId}%`,
  }
}

export async function cleanupQuotationsByTag(quoteTag: string) {
  const env = parseE2EEnv(process.env)
  const filters = buildCleanupFilters(quoteTag)

  if (!env.supabaseServiceRoleKey) {
    if (env.target === 'local') {
      return { deleted: 0, skipped: true as const }
    }

    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for staging cleanup')
  }

  const supabase = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: { persistSession: false },
  })

  const { error, count } = await supabase
    .from('quotations')
    .delete({ count: 'exact' })
    .or(`observaciones.ilike.${filters.observacionesLike},cliente_nombre.ilike.${filters.clienteNombreLike}`)

  if (error) {
    throw new Error(`cleanup failed: ${error.message}`)
  }

  return { deleted: count ?? 0, skipped: false as const }
}

async function runCleanupCli() {
  const quoteTag = process.env.E2E_QUOTE_TAG?.trim()
  if (!quoteTag) {
    throw new Error('E2E_QUOTE_TAG is required when using npm run e2e:cleanup')
  }

  const result = await cleanupQuotationsByTag(quoteTag)
  if (result.skipped) {
    return
  }
}

if (process.argv.includes('--run')) {
  void runCleanupCli()
}
