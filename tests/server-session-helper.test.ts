import { describe, expect, it, vi, beforeEach } from 'vitest'

const { createServerSupabaseClient } = vi.hoisted(() => ({
  createServerSupabaseClient: vi.fn(),
}))

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient,
}))

import { getServerSession, requireServerSession } from '@/lib/server-session'

function createSupabaseMock({ withUser }: { withUser: boolean }) {
  const authUser = withUser
    ? { id: 'u-10', email: 'manager@test.dev' }
    : null

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: authUser },
        error: null,
      }),
    },
    from: vi.fn((table: string) => {
      if (table === 'profiles') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: withUser
                  ? {
                    id: 'u-10',
                    full_name: 'Manager User',
                    role: 'manager',
                    assigned_store_id: 'store-1',
                    created_at: '2026-04-20T00:00:00.000Z',
                    updated_at: '2026-04-20T00:00:00.000Z',
                  }
                  : null,
                error: null,
              }),
            })),
          })),
        }
      }

      if (table === 'stores') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: 'store-1',
                  code: 'CENTRO',
                  name: 'Sucursal Centro',
                  active: true,
                  created_at: '2026-04-20T00:00:00.000Z',
                },
                error: null,
              }),
            })),
          })),
        }
      }

      throw new Error(`Tabla no esperada en test: ${table}`)
    }),
  }
}

describe('server session helper contract', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('retorna contexto tipado de sesión para rutas servidor', async () => {
    createServerSupabaseClient.mockResolvedValue(createSupabaseMock({ withUser: true }))

    const result = await getServerSession()

    expect(result.session?.id).toBe('u-10')
    expect(result.profile?.nombre).toBe('Manager User')
    expect(result.storeScope).toBe('Sucursal Centro')
    expect(result.supabase).toBeDefined()
  })

  it('retorna 401 tipado al requerir sesión sin usuario autenticado', async () => {
    createServerSupabaseClient.mockResolvedValue(createSupabaseMock({ withUser: false }))

    const result = await requireServerSession()

    expect(result.ok).toBe(false)
    if (result.ok) {
      throw new Error('Se esperaba resultado no autenticado')
    }
    expect(result.response.status).toBe(401)
    await expect(result.response.json()).resolves.toEqual({
      error: { code: 'UNAUTHORIZED', message: 'No autorizado' },
    })
  })
})
