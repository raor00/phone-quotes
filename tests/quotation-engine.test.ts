import { describe, expect, it } from 'vitest'
import { calculateQuotationWithRules } from '@/lib/quotation-engine'
import { defaultQuotationFaults } from '@/lib/quotation-utils'

describe('calculateQuotationWithRules', () => {
  it('mantiene score perfecto cuando no hay fallas', () => {
    const result = calculateQuotationWithRules({
      model: 'iPhone 15 Pro Max',
      salePrice: 700,
      batteryPercent: 87,
      faults: defaultQuotationFaults,
      answers: { cajaOriginal: true, faceIdFunciona: true, historialPiezaCambiada: false, pantallaCambiada: false },
    })

    expect(result.perfectReceive).toBe(500)
    expect(result.totalDeduction).toBe(0)
    expect(result.receivePrice).toBe(500)
    expect(result.score).toBe(10)
  })

  it('aplica deducciones por pantalla y sin caja original', () => {
    const result = calculateQuotationWithRules({
      model: 'iPhone 15 Pro Max',
      salePrice: 700,
      batteryPercent: 87,
      faults: { ...defaultQuotationFaults, pantalla: true },
      answers: { cajaOriginal: false },
    })

    expect(result.totalDeduction).toBe(108)
    expect(result.receivePrice).toBe(392)
    expect(result.breakdown.some((item) => item.question_key === 'fault_pantalla')).toBe(true)
    expect(result.breakdown.some((item) => item.question_key === 'caja_original')).toBe(true)
  })

  it('aplica descuento incremental por batería menor a 83%', () => {
    const result = calculateQuotationWithRules({
      model: 'iPhone 15 Pro Max',
      salePrice: 700,
      batteryPercent: 75,
      faults: defaultQuotationFaults,
      answers: { cajaOriginal: true },
    })

    expect(result.totalDeduction).toBe(32)
    expect(result.receivePrice).toBe(468)
    expect(result.breakdown.some((item) => item.question_key === 'battery_percent')).toBe(true)
  })

  it('usa fallback para modelos sin referencia', () => {
    const result = calculateQuotationWithRules({
      model: 'iPhone desconocido',
      salePrice: 100,
      batteryPercent: 100,
      faults: defaultQuotationFaults,
      answers: {},
    })

    expect(result.perfectReceive).toBe(62)
    expect(result.receivePrice).toBe(62)
  })
})
