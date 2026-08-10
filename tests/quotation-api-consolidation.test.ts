import { afterEach, describe, expect, it, vi } from 'vitest'
import { quotationApi } from '@/lib/api/quotation-client'

function mockOk(payload: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => payload,
  } as Response
}

describe('quotation API consolidation', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('usa endpoints canónicos para save/load (compatibilidad temporal)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockOk({ quotationId: 'q-1', quotation: { id: 'q-1' } }))
    vi.stubGlobal('fetch', fetchMock)

    await quotationApi.save({
      fecha: '2026-04-20',
      cliente_nombre: 'Ana',
      cliente_cedula: '123',
      vendedor_nombre: 'Vendedor',
      tienda: 'Sucursal Centro',
      imei: '123456789012345',
      modelo: 'iPhone 13',
      gb: 128,
      bateria: 90,
      precio_venta_referencia: 450,
      precio_recepcion: 300,
      puntaje: 9,
      detalles: {},
      observaciones: null,
    })

    await quotationApi.load('q-1')

    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/quotations', expect.objectContaining({ method: 'POST' }))
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/quotations/q-1', expect.objectContaining({ method: 'GET' }))
  })

  it('expone y usa endpoints canónicos para list/update/reference-price', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockOk({ quotations: [] }))
      .mockResolvedValueOnce(mockOk({ quotation: { id: 'q-9' } }))
      .mockResolvedValueOnce(mockOk({ averagePrice: 399.99, sampleSize: 3 }))

    vi.stubGlobal('fetch', fetchMock)

    const api = quotationApi as unknown as {
      listRecent: (limit?: number) => Promise<unknown>
      update: (id: string, body: Record<string, unknown>) => Promise<unknown>
      getReferencePrice: (params: { model: string; gb?: number }) => Promise<unknown>
    }

    await api.listRecent(15)
    await api.update('q-9', { observaciones: 'ok' })
    await api.getReferencePrice({ model: 'iPhone 13', gb: 128 })

    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/quotations?limit=15', expect.objectContaining({ method: 'GET' }))
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/quotations/q-9', expect.objectContaining({ method: 'PUT' }))
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/quotations/reference-price?model=iPhone+13&gb=128', expect.objectContaining({ method: 'GET' }))
  })

  it('expone endpoint canónico para assets del wizard', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockOk({ assets: [{ model: 'iPhone 13', question_key: 'pantalla', asset_path: '/quotation-wizard/iphone-13/pantalla.svg' }] }))

    vi.stubGlobal('fetch', fetchMock)

    const api = quotationApi as unknown as {
      listImageAssets: () => Promise<unknown>
    }

    await api.listImageAssets()

    expect(fetchMock).toHaveBeenCalledWith('/api/quotations/image-assets', expect.objectContaining({ method: 'GET' }))
  })
})
