import { describe, expect, it } from 'vitest'
import { parseSocialQuotationText } from '@/lib/quotation-parser'
import { analyzeSocialQuotation } from '@/lib/social-quotation'

const socialTemplate = `Por favor indicar los siguientes requisitos para poder hacerle el cálculo aproximado a su equipo.

✅Modelo: 15 pro max
✅Capacidad de memoria (GB): 512gb
✅Porcentaje de batería: 87%
✅Face ID en funcionamiento: si
✅Historial de pieza cambiada: no
✅Pantalla cambiada:no
✅Detalles del equipo como golpes o rayones: tiene la pantalla rota en la parte superior
✅Posee caja original o no?:`

describe('parseSocialQuotationText', () => {
  it('parsea el formulario de redes del cliente', () => {
    const result = parseSocialQuotationText(socialTemplate)

    expect(result.fields.modelo).toBe('iPhone 15 Pro Max')
    expect(result.fields.gb).toBe(512)
    expect(result.fields.bateria).toBe(87)
    expect(result.fields.faceIdFunciona).toBe(true)
    expect(result.fields.historialPiezaCambiada).toBe(false)
    expect(result.fields.pantallaCambiada).toBe(false)
    expect(result.fields.detallesFisicos).toContain('pantalla rota')
    expect(result.fields.cajaOriginal).toBeNull()
    expect(result.missing).toContain('caja original')
  })

  it('genera advertencia cuando detecta daño de pantalla por descripción', () => {
    const result = parseSocialQuotationText(socialTemplate)

    expect(result.warnings.some((item) => item.toLowerCase().includes('pantalla'))).toBe(true)
  })
})

describe('analyzeSocialQuotation', () => {
  it('convierte la descripción en fallas útiles para la cotización', () => {
    const result = analyzeSocialQuotation(socialTemplate)

    expect(result.faults.pantalla).toBe(true)
    expect(result.faults.faceId).toBe(false)
    expect(result.warnings.some((item) => item.toLowerCase().includes('pantalla'))).toBe(true)
  })
})
