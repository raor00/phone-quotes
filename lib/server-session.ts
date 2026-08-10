import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import type { User } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/schema.types'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { supabasePublishableKey, supabaseUrl } from '@/lib/supabase/config'
import { normalizeSessionUser, type SessionUser } from '@/lib/session/session-user'

type ProfileRow = Database['public']['Tables']['profiles']['Row']
type StoreRow = Database['public']['Tables']['stores']['Row']

async function fetchSessionProfile(userId: string) {
  const supabase = await createServerSupabaseClient()

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, role, assigned_store_id, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle()

  if (profileError) {
    throw new Error(profileError.message)
  }

  let store: StoreRow | null = null

  const assignedStoreId = profile?.assigned_store_id

  if (assignedStoreId) {
    const { data: assignedStore, error: storeError } = await supabase
      .from('stores')
      .select('id, code, name, active, created_at')
      .eq('id', assignedStoreId)
      .maybeSingle()

    if (storeError) {
      throw new Error(storeError.message)
    }

    store = assignedStore
  }

  return {
    profile,
    store,
  }
}

function mapSessionUser(user: User, profile: ProfileRow | null, store: StoreRow | null): SessionUser {
  return normalizeSessionUser({
    authUser: { id: user.id, email: user.email ?? null },
    profile,
    store,
  })
}

export async function getSessionUser() {
  const supabase = await createServerSupabaseClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return {
      supabase,
      user: null,
    }
  }

  const { profile, store } = await fetchSessionProfile(user.id)

  return {
    supabase,
    user: mapSessionUser(user, profile, store),
  }
}

export async function getServerSession() {
  const { supabase, user } = await getSessionUser()
  return {
    supabase,
    session: user,
    profile: user,
    storeScope: user?.tienda_asignada ?? null,
  }
}

export async function requireServerSession() {
  const context = await getSessionUser()
  if (!context.user) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'No autorizado' } },
        { status: 401 }
      ),
      ...context,
    }
  }

  return {
    ok: true as const,
    ...context,
  }
}

export async function requireApiAuth() {
  const context = await getSessionUser()

  if (!context.user) {
    return NextResponse.json(
      { error: { code: 'UNAUTHORIZED', message: 'No autorizado' } },
      { status: 401 }
    )
  }

  return null
}

export async function requireMiddlewareAuth(request: NextRequest) {
  if (!supabaseUrl || !supabasePublishableKey) {
    return NextResponse.json(
      { error: 'Missing Supabase environment variables' },
      { status: 500 }
    )
  }

  const response = NextResponse.next({ request })

  const supabase = createServerClient<Database>(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          request.cookies.set(name, value)
          response.cookies.set(name, value, options)
        }
      },
    },
  })

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json(
      { error: { code: 'UNAUTHORIZED', message: 'No autorizado' } },
      { status: 401 }
    )
  }

  return response
}

export async function protectRequest(request: NextRequest) {
  const { user } = await getSessionUser()

  if (user) {
    return NextResponse.next()
  }

  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json(
      { error: { code: 'UNAUTHORIZED', message: 'No autorizado' } },
      { status: 401 }
    )
  }

  return NextResponse.redirect(new URL('/quotes', request.url))
}
