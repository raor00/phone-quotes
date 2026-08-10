import { describe, expect, it } from 'vitest'
import { normalizeSessionUser } from '@/lib/session/session-user'

describe('normalizeSessionUser', () => {
  it('mapea rol seller a vendedor y conserva tienda asignada', () => {
    const user = normalizeSessionUser({
      authUser: { id: 'u-1', email: 'seller@test.dev' },
      profile: {
        id: 'u-1',
        full_name: 'Maria Seller',
        role: 'seller',
        assigned_store_id: 'store-1',
      },
      store: { id: 'store-1', name: 'Sucursal Centro' },
    })

    expect(user).toEqual({
      id: 'u-1',
      nombre: 'Maria Seller',
      role: 'vendedor',
      tienda_asignada: 'Sucursal Centro',
      tienda_asignada_id: 'store-1',
      email: 'seller@test.dev',
    })
  })

  it('usa fallback Operador sin perfil ni tienda', () => {
    const user = normalizeSessionUser({
      authUser: { id: 'u-2', email: null },
      profile: null,
      store: null,
    })

    expect(user).toEqual({
      id: 'u-2',
      nombre: 'Operador',
      role: null,
      tienda_asignada: null,
      tienda_asignada_id: null,
      email: null,
    })
  })
})
