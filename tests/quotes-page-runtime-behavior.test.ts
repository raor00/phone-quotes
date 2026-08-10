// @vitest-environment jsdom

import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import QuotesPage from '@/app/quotes/page'

vi.mock('swr', () => ({
  default: vi.fn(() => ({ data: [], mutate: vi.fn() })),
}))

vi.mock('@/components/erp/sidebar', () => ({
  Sidebar: () => React.createElement('aside', { 'data-testid': 'sidebar' }),
}))

vi.mock('@/components/erp/quotation-wizard', () => ({
  QuotationWizard: () => React.createElement('section', { 'data-testid': 'quotation-wizard' }),
}))

vi.mock('@/components/quotes/recent-quotations', () => ({
  RecentQuotations: () => React.createElement('section', { 'data-testid': 'recent-quotations' }),
}))

vi.mock('@/components/ui/sonner', () => ({
  Toaster: () => React.createElement('div', { 'data-testid': 'toaster' }),
}))

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

vi.mock('@/lib/auth-context', () => ({
  useAuth: () => ({
    user: {
      id: 'u-1',
      nombre: 'Vendedor Demo',
      role: 'vendedor',
      tienda_asignada: 'Sucursal Norte',
      tienda_asignada_id: 'store-1',
      email: 'seller@test.dev',
    },
  }),
}))

vi.mock('@/lib/store-context', () => ({
  useStore: () => ({
    effectiveStore: 'Sucursal Norte',
  }),
}))

vi.mock('@/lib/api/quotation-client', () => ({
  quotationApi: {
    listRecent: vi.fn(async () => ({ quotations: [] })),
    listImageAssets: vi.fn(async () => ({ assets: [] })),
    getReferencePrice: vi.fn(async () => ({ averagePrice: 450, sampleSize: 1 })),
    calculate: vi.fn(),
    parseSocial: vi.fn(async () => ({ parsed: { fields: {}, faults: {}, missing: [], warnings: [] } })),
    create: vi.fn(async () => ({ quotationId: 'q-1', quotation: { id: 'q-1' } })),
    getById: vi.fn(),
    update: vi.fn(),
  },
}))

import { quotationApi } from '@/lib/api/quotation-client'
import type { CalculateQuotationResponse } from '@/lib/api/contracts'

function selectFieldByLabel(labelText: string, selector: 'input' | 'select' | 'textarea' = 'input') {
  const label = screen.getByText(labelText)
  const wrapper = label.closest('div')
  if (!wrapper) throw new Error(`No se encontró wrapper para: ${labelText}`)
  const field = wrapper.querySelector(selector)
  if (!field) throw new Error(`No se encontró ${selector} para: ${labelText}`)
  return field as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
}

async function openManualModeAndFillRequiredFields() {
  fireEvent.click(screen.getByRole('button', { name: /Formulario manual/i }))

  fireEvent.change(selectFieldByLabel('Modelo *', 'select'), { target: { value: 'iPhone 13' } })
  fireEvent.change(selectFieldByLabel('Precio venta referencia ($) *'), { target: { value: '450' } })
  fireEvent.change(selectFieldByLabel('Nombre del cliente *'), { target: { value: 'Ana Pérez' } })
  fireEvent.change(selectFieldByLabel('Cedula *'), { target: { value: '12345678' } })
  fireEvent.change(selectFieldByLabel('Vendedor *'), { target: { value: 'Vendedor Demo' } })
  fireEvent.change(selectFieldByLabel('IMEI *'), { target: { value: '123456789012345' } })

  await new Promise((resolve) => window.setTimeout(resolve, 320))
}

describe('quotes page runtime behavior for API calculation', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        media: '(max-width: 767px)',
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('dispara cálculo API con payload tipado en modo manual y refleja éxito visual', async () => {
    const calculateMock = vi.mocked(quotationApi.calculate)
    calculateMock.mockResolvedValue({
      result: {
        perfectReceive: 250,
        totalDeduction: 40,
        receivePrice: 210,
        score: 8.7,
        breakdown: [],
      },
    })

    render(React.createElement(QuotesPage))

    await openManualModeAndFillRequiredFields()

    await waitFor(() => expect(calculateMock).toHaveBeenCalled())
    expect(calculateMock).toHaveBeenCalledWith(expect.objectContaining({
      model: 'iPhone 13',
      salePrice: 450,
      batteryPercent: 100,
      wizard: expect.objectContaining({
        gb: '128',
        step: 'manual',
      }),
    }))

    await waitFor(() => {
      expect(screen.getByText('$210.00')).toBeTruthy()
    })
  })

  it('expone loading visible, deshabilita acciones y muestra error recuperable cuando falla cálculo API', async () => {
    let rejectRequest: ((reason?: unknown) => void) | null = null
    const calculatePromise = new Promise<CalculateQuotationResponse>((_resolve, reject) => {
      rejectRequest = reject
    })

    const calculateMock = vi.mocked(quotationApi.calculate)
    calculateMock.mockImplementation(() => calculatePromise)

    render(React.createElement(QuotesPage))

    await openManualModeAndFillRequiredFields()

    const printButton = screen.getByRole('button', { name: /Imprimir cotizacion/i }) as HTMLButtonElement
    const saveButton = screen.getByRole('button', { name: /Guardar cotizacion/i }) as HTMLButtonElement

    expect(screen.getByRole('status', { name: /Calculando cotización/i })).toBeTruthy()
    expect(printButton.disabled).toBe(true)
    expect(saveButton.disabled).toBe(true)

    if (rejectRequest) {
      ;(rejectRequest as (reason?: unknown) => void)(new Error('Cálculo API no disponible'))
    }

    await waitFor(() => {
      expect(screen.getByText('Error de cálculo API')).toBeTruthy()
      expect(screen.getByText('Cálculo API no disponible')).toBeTruthy()
    })
  })
})
