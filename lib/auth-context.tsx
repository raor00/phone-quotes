'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import type { Database } from '@/lib/supabase/schema.types'
import { normalizeSessionUser } from '@/lib/session/session-user'

type ProfileRow = Database['public']['Tables']['profiles']['Row']
type StoreRow = Database['public']['Tables']['stores']['Row']

export interface AuthUser {
  id: string
  email: string | null
  nombre: string
  role: 'admin' | 'manager' | 'vendedor' | null
  tienda_asignada: string | null
  tienda_asignada_id: string | null
}

interface AuthContextValue {
  user: AuthUser | null
  session: Session | null
  loading: boolean
  error: string | null
  signInWithPassword: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  refreshSession: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function mapAuthUser(session: Session, profile: ProfileRow | null, store: StoreRow | null): AuthUser {
  const normalized = normalizeSessionUser({
    authUser: { id: session.user.id, email: session.user.email ?? null },
    profile,
    store,
  })

  return {
    id: normalized.id,
    email: normalized.email,
    nombre: normalized.nombre,
    role: normalized.role,
    tienda_asignada: normalized.tienda_asignada,
    tienda_asignada_id: normalized.tienda_asignada_id,
  }
}

async function fetchProfileAndStore(userId: string) {
  const supabase = createClient()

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

    store = assignedStore ?? null
  }

  return {
    profile,
    store,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refreshSession = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const supabase = createClient()
      const { data, error: sessionError } = await supabase.auth.getSession()

      if (sessionError) {
        throw sessionError
      }

      const currentSession = data.session
      setSession(currentSession)

      if (!currentSession) {
        setUser(null)
        return
      }

      const { profile, store } = await fetchProfileAndStore(currentSession.user.id)
      setUser(mapAuthUser(currentSession, profile, store))
    } catch (err) {
      setUser(null)
      setSession(null)
      setError(err instanceof Error ? err.message : 'No fue posible resolver la sesión')
    } finally {
      setLoading(false)
    }
  }, [])

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    setError(null)

    const supabase = createClient()
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })

    if (signInError) {
      throw signInError
    }

    await refreshSession()
  }, [refreshSession])

  const signOut = useCallback(async () => {
    setError(null)

    const supabase = createClient()
    const { error: signOutError } = await supabase.auth.signOut()

    if (signOutError) {
      throw signOutError
    }

    setUser(null)
    setSession(null)
  }, [])

  useEffect(() => {
    const refreshTimer = window.setTimeout(() => {
      void refreshSession()
    }, 0)

    const supabase = createClient()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession)

      if (!nextSession) {
        setUser(null)
        setLoading(false)
        return
      }

      try {
        const { profile, store } = await fetchProfileAndStore(nextSession.user.id)
        setUser(mapAuthUser(nextSession, profile, store))
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No fue posible sincronizar el perfil')
      } finally {
        setLoading(false)
      }
    })

    return () => {
      window.clearTimeout(refreshTimer)
      subscription.unsubscribe()
    }
  }, [refreshSession])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      loading,
      error,
      signInWithPassword,
      signOut,
      refreshSession,
    }),
    [user, session, loading, error, signInWithPassword, signOut, refreshSession]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within <AuthProvider>')
  }
  return context
}

export function isAuthenticated(session: Session | null, user: AuthUser | null) {
  return Boolean(session && user)
}
