import type { Database } from '@/lib/supabase/schema.types'

type RuleInsert = Database['public']['Tables']['quotation_rules']['Insert']
type RuleUpdate = Database['public']['Tables']['quotation_rules']['Update']

export function buildRuleInsertPayload(input: RuleInsert): RuleInsert {
  return {
    ...input,
    active: input.active ?? true,
  }
}

export function buildRuleUpdatePayload(input: RuleUpdate): RuleUpdate {
  return {
    ...input,
    updated_at: new Date().toISOString(),
  }
}
