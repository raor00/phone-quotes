export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
export const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

export function hasSupabaseEnv() {
  return Boolean(supabaseUrl && supabasePublishableKey)
}
