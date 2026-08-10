import type { Database } from '@/lib/supabase/schema.types'

type ProfileRow = Pick<
  Database['public']['Tables']['profiles']['Row'],
  'id' | 'full_name' | 'role' | 'assigned_store_id'
>
type StoreRow = Pick<Database['public']['Tables']['stores']['Row'], 'id' | 'name'>

type AuthUserInput = {
  id: string
  email?: string | null
}

export type SessionUser = {
  id: string
  nombre: string
  role: 'admin' | 'manager' | 'vendedor' | null
  tienda_asignada: string | null
  tienda_asignada_id: string | null
  email: string | null
}

export type SessionStoreScope = {
  mode: 'single' | 'multi'
  effectiveStoreId: string | null
  accessibleStoreIds: string[]
}

export function resolveSessionStoreScope({
  role,
  assignedStoreId,
  accessibleStoreIds,
  preferredStoreId,
}: {
  role: SessionUser['role'] | 'seller' | 'manager' | 'admin'
  assignedStoreId: string | null
  accessibleStoreIds: string[]
  preferredStoreId?: string | null
}): SessionStoreScope {
  const normalizedRole = role === 'seller' ? 'vendedor' : role

  if (normalizedRole === 'vendedor') {
    return {
      mode: 'single',
      effectiveStoreId: assignedStoreId,
      accessibleStoreIds: assignedStoreId ? [assignedStoreId] : [],
    }
  }

  if (preferredStoreId && accessibleStoreIds.includes(preferredStoreId)) {
    return {
      mode: 'multi',
      effectiveStoreId: preferredStoreId,
      accessibleStoreIds,
    }
  }

  return {
    mode: 'multi',
    effectiveStoreId: accessibleStoreIds[0] ?? null,
    accessibleStoreIds,
  }
}

export function normalizeSessionUser({
  authUser,
  profile,
  store,
}: {
  authUser: AuthUserInput
  profile: ProfileRow | null
  store: StoreRow | null
}): SessionUser {
  const role = profile?.role === 'seller' ? 'vendedor' : profile?.role ?? null

  return {
    id: authUser.id,
    nombre: profile?.full_name || authUser.email || 'Operador',
    role,
    tienda_asignada: store?.name ?? null,
    tienda_asignada_id: profile?.assigned_store_id ?? null,
    email: authUser.email ?? null,
  }
}
