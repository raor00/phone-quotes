import { describe, expect, it, vi, afterEach } from 'vitest'
import { resolveSessionStoreScope } from '@/lib/session/session-user'
import { GET as getReferencePrice } from '@/app/api/quotations/reference-price/route'
import { POST as postParseSocial } from '@/app/api/quotations/parse-social/route'
import { POST as postCalculate } from '@/app/api/quotations/calculate/route'
import { GET as getQuotations, POST as postQuotations } from '@/app/api/quotations/route'
import { GET as getQuotationById, PUT as putQuotationById } from '@/app/api/quotations/[id]/route'

vi.mock('@/lib/server-session', () => ({
  getSessionUser: vi.fn(),
  requireServerSession: vi.fn(),
}))

import { getSessionUser, requireServerSession } from '@/lib/server-session'

const getSessionUserMock = getSessionUser as unknown as { mockResolvedValue: (value: unknown) => void }
const requireServerSessionMock = requireServerSession as unknown as { mockResolvedValue: (value: unknown) => void }

type EqChain = {
  eq: ReturnType<typeof vi.fn>
  limit: ReturnType<typeof vi.fn>
  then: (resolve: (value: { data: Array<{ precio_venta: number }>; error: null }) => unknown) => unknown
}

function buildProductsQueryRecorder() {
  const calls: Array<[string, unknown]> = []

  const query: EqChain = {
    eq: vi.fn((column: string, value: unknown) => {
      calls.push([column, value])
      return query
    }),
    limit: vi.fn(() => query),
    then(resolve) {
      return Promise.resolve(resolve({ data: [{ precio_venta: 450 }], error: null }))
    },
  }

  return {
    query,
    calls,
  }
}

function buildQuotationsListRecorder() {
  const calls: Array<[string, unknown]> = []

  const query = {
    order: vi.fn(() => query),
    limit: vi.fn(() => query),
    eq: vi.fn((column: string, value: unknown) => {
      calls.push([column, value])
      return query
    }),
    then(resolve: (value: { data: unknown[]; error: null }) => unknown) {
      return Promise.resolve(resolve({ data: [], error: null }))
    },
  }

  return { query, calls }
}

function buildQuotationByIdRecorder(data: unknown | null) {
  const calls: Array<[string, unknown]> = []

  const query = {
    eq: vi.fn((column: string, value: unknown) => {
      calls.push([column, value])
      return query
    }),
    select: vi.fn(() => query),
    maybeSingle: vi.fn(async () => ({ data, error: null })),
  }

  return { query, calls }
}

describe('session scope and route guards', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('resuelve alcance de multi-tienda para manager y permite selección válida', () => {
    const scope = resolveSessionStoreScope({
      role: 'manager',
      assignedStoreId: null,
      accessibleStoreIds: ['store-a', 'store-b'],
      preferredStoreId: 'store-b',
    })

    expect(scope).toEqual({
      mode: 'multi',
      effectiveStoreId: 'store-b',
      accessibleStoreIds: ['store-a', 'store-b'],
    })
  })

  it('bloquea parse-social con 401 cuando no hay sesión', async () => {
    requireServerSessionMock.mockResolvedValue({
      ok: false,
      response: Response.json({ error: { code: 'UNAUTHORIZED', message: 'No autorizado' } }, { status: 401 }) as unknown,
      user: null,
      supabase: null,
    })

    const response = await postParseSocial(new Request('http://localhost/api/quotations/parse-social', {
      method: 'POST',
      body: JSON.stringify({ text: 'texto' }),
      headers: { 'Content-Type': 'application/json' },
    }))

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: { code: 'UNAUTHORIZED', message: 'No autorizado' } })
  })

  it('bloquea calculate con 401 cuando no hay sesión', async () => {
    requireServerSessionMock.mockResolvedValue({
      ok: false,
      response: Response.json({ error: { code: 'UNAUTHORIZED', message: 'No autorizado' } }, { status: 401 }) as unknown,
      user: null,
      supabase: null as unknown,
    })

    const response = await postCalculate(new Request('http://localhost/api/quotations/calculate', {
      method: 'POST',
      body: JSON.stringify({ model: 'iPhone 13' }),
      headers: { 'Content-Type': 'application/json' },
    }))

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: { code: 'UNAUTHORIZED', message: 'No autorizado' } })
  })

  it('retorna 400 tipado en parse-social cuando body no cumple contrato', async () => {
    requireServerSessionMock.mockResolvedValue({
      ok: true,
      user: {
        id: 'u-1',
        nombre: 'Operador',
        role: 'manager',
        tienda_asignada: null,
        tienda_asignada_id: null,
        email: 'manager@test.dev',
      },
      supabase: {} as unknown,
    })

    const response = await postParseSocial(new Request('http://localhost/api/quotations/parse-social', {
      method: 'POST',
      body: JSON.stringify({ text: '' }),
      headers: { 'Content-Type': 'application/json' },
    }))

    const payload = await response.json() as { error: { code: string } }

    expect(response.status).toBe(400)
    expect(payload.error.code).toBe('VALIDATION_ERROR')
  })

  it('bloquea listado de cotizaciones con 401 cuando falta sesión', async () => {
    getSessionUserMock.mockResolvedValue({
      supabase: null,
      user: null,
    })

    const response = await getQuotations(new Request('http://localhost/api/quotations?limit=20'))

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: { code: 'UNAUTHORIZED', message: 'No autorizado' } })
  })

  it('retorna 400 tipado en reference-price con storeId inválido', async () => {
    getSessionUserMock.mockResolvedValue({
      supabase: {},
      user: {
        id: 'u-1',
        nombre: 'Operador',
        role: 'manager',
        tienda_asignada: null,
        tienda_asignada_id: null,
        email: 'manager@test.dev',
      },
    })

    const response = await getReferencePrice(new Request('http://localhost/api/quotations/reference-price?model=iPhone%2013&storeId=not-a-uuid'))
    const payload = await response.json() as { error: { code: string } }

    expect(response.status).toBe(400)
    expect(payload.error.code).toBe('VALIDATION_ERROR')
  })

  it('retorna 400 tipado al intentar guardar cotización con payload inválido', async () => {
    getSessionUserMock.mockResolvedValue({
      supabase: {},
      user: {
        id: 'u-3',
        nombre: 'Seller',
        role: 'vendedor',
        tienda_asignada: 'Sucursal Norte',
        tienda_asignada_id: 'store-1',
        email: 'seller@test.dev',
      },
    })

    const response = await postQuotations(new Request('http://localhost/api/quotations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fecha: '2026-04-20',
        cliente_nombre: '',
      }),
    }))

    const payload = await response.json() as { error: { code: string; fieldErrors?: Record<string, string[]> } }

    expect(response.status).toBe(400)
    expect(payload.error.code).toBe('VALIDATION_ERROR')
    expect(payload.error.fieldErrors?.cliente_nombre).toBeDefined()
  })

  it('aplica storeId explícito para operador multi-tienda no vendedor', async () => {
    const recorder = buildProductsQueryRecorder()

    getSessionUserMock.mockResolvedValue({
      supabase: {
        from: vi.fn(() => ({
          select: vi.fn(() => recorder.query),
        })),
      },
      user: {
        id: 'u-2',
        nombre: 'Manager',
        role: 'manager',
        tienda_asignada: null,
        tienda_asignada_id: null,
        email: 'manager@test.dev',
      },
    })

    const storeId = '4a0bf4d2-17d9-4651-b7b9-5a1df8cdf8f1'
    const response = await getReferencePrice(new Request(`http://localhost/api/quotations/reference-price?model=iPhone%2013&storeId=${storeId}`))

    expect(response.status).toBe(200)
    expect(recorder.calls).toContainEqual(['tienda', storeId])
    expect(recorder.calls).not.toContainEqual(['tienda', null])
  })

  it('aplica filtro por tienda asignada al listar cotizaciones para vendedor', async () => {
    const recorder = buildQuotationsListRecorder()

    getSessionUserMock.mockResolvedValue({
      supabase: {
        from: vi.fn(() => ({
          select: vi.fn(() => recorder.query),
        })),
      },
      user: {
        id: 'u-3',
        nombre: 'Seller',
        role: 'vendedor',
        tienda_asignada: 'Sucursal Norte',
        tienda_asignada_id: 'store-1',
        email: 'seller@test.dev',
      },
    })

    const response = await getQuotations(new Request('http://localhost/api/quotations?limit=20'))
    expect(response.status).toBe(200)
    expect(recorder.calls).toContainEqual(['store_id', 'store-1'])
  })

  it('bloquea lectura de cotización fuera de tienda asignada para vendedor (404)', async () => {
    const recorder = buildQuotationByIdRecorder(null)

    getSessionUserMock.mockResolvedValue({
      supabase: {
        from: vi.fn(() => ({
          select: vi.fn(() => recorder.query),
        })),
      },
      user: {
        id: 'u-3',
        nombre: 'Seller',
        role: 'vendedor',
        tienda_asignada: 'Sucursal Norte',
        tienda_asignada_id: 'store-1',
        email: 'seller@test.dev',
      },
    })

    const quotationId = 'f9784f03-41d0-4be6-82da-c09d8f5349e3'
    const response = await getQuotationById(new Request(`http://localhost/api/quotations/${quotationId}`), {
      params: Promise.resolve({ id: quotationId }),
    })

    expect(response.status).toBe(404)
    expect(recorder.calls).toContainEqual(['id', quotationId])
    expect(recorder.calls).toContainEqual(['store_id', 'store-1'])
  })

  it('bloquea actualización de cotización fuera de tienda asignada para vendedor (404)', async () => {
    const recorder = buildQuotationByIdRecorder(null)

    getSessionUserMock.mockResolvedValue({
      supabase: {
        from: vi.fn(() => ({
          update: vi.fn(() => recorder.query),
        })),
      },
      user: {
        id: 'u-3',
        nombre: 'Seller',
        role: 'vendedor',
        tienda_asignada: 'Sucursal Norte',
        tienda_asignada_id: 'store-1',
        email: 'seller@test.dev',
      },
    })

    const quotationId = 'f9784f03-41d0-4be6-82da-c09d8f5349e3'
    const response = await putQuotationById(new Request(`http://localhost/api/quotations/${quotationId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ observaciones: 'Intento fuera de alcance' }),
    }), {
      params: Promise.resolve({ id: quotationId }),
    })

    expect(response.status).toBe(404)
    expect(recorder.calls).toContainEqual(['id', quotationId])
    expect(recorder.calls).toContainEqual(['store_id', 'store-1'])
  })

  it('acepta payload tipado de cálculo y responde resultado serializable', async () => {
    requireServerSessionMock.mockResolvedValue({
      ok: true,
      user: {
        id: 'u-3',
        nombre: 'Seller',
        role: 'vendedor',
        tienda_asignada: 'Sucursal Norte',
        tienda_asignada_id: 'store-1',
        email: 'seller@test.dev',
      },
      supabase: {
        from: vi.fn(() => ({
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              in: vi.fn(() => ({
                order: vi.fn(async () => ({ data: [], error: null })),
              })),
            })),
          })),
        })),
      },
    })

    const response = await postCalculate(new Request('http://localhost/api/quotations/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'iPhone 13',
        salePrice: 500,
        batteryPercent: 100,
        faults: {
          pantalla: false,
          bateria: false,
          faceId: false,
          camara: false,
          tapaTrasera: false,
          botones: false,
          parlantesMic: false,
          puertoCarga: false,
          senal: false,
          danoAgua: false,
          noEnciende: false,
        },
        answers: {
          cajaOriginal: true,
        },
        wizard: {
          gb: '128',
          step: 'manual',
        },
      }),
    }))

    const payload = await response.json() as { result: { receivePrice: number; score: number } }
    expect(response.status).toBe(200)
    expect(typeof payload.result.receivePrice).toBe('number')
    expect(typeof payload.result.score).toBe('number')
  })
})
