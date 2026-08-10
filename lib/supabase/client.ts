import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabasePublishableKey, supabaseUrl } from '@/lib/supabase/config'
import type { Database } from '@/lib/supabase/schema.types'

let browserClient: SupabaseClient<Database> | null = null

function assertSupabaseEnv() {
  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      'Missing Supabase environment variables: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY'
    )
  }
}

export function createClient() {
  assertSupabaseEnv()

  if (!browserClient) {
    browserClient = createBrowserClient<Database>(supabaseUrl, supabasePublishableKey)
  }

  return browserClient
}
