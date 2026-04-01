export const quotationModels = [
  'iPhone 11',
  'iPhone 11 Pro',
  'iPhone 11 Pro Max',
  'iPhone 12',
  'iPhone 12 Mini',
  'iPhone 12 Pro',
  'iPhone 12 Pro Max',
  'iPhone 13',
  'iPhone 13 Mini',
  'iPhone 13 Pro',
  'iPhone 13 Pro Max',
  'iPhone 14',
  'iPhone 14 Plus',
  'iPhone 14 Pro',
  'iPhone 14 Pro Max',
  'iPhone 15',
  'iPhone 15 Plus',
  'iPhone 15 Pro',
  'iPhone 15 Pro Max',
  'iPhone 16',
  'iPhone 16 Plus',
  'iPhone 16 Pro',
  'iPhone 16 Pro Max',
  'iPhone 17',
  'iPhone 17 Plus',
  'iPhone 17 Pro',
  'iPhone 17 Pro Max',
] as const

export const quotationDefaultSalePrice: Record<string, number> = {
  'iPhone 11': 160,
  'iPhone 11 Pro': 200,
  'iPhone 11 Pro Max': 230,
  'iPhone 12': 220,
  'iPhone 12 Mini': 200,
  'iPhone 12 Pro': 260,
  'iPhone 12 Pro Max': 300,
  'iPhone 13': 280,
  'iPhone 13 Mini': 255,
  'iPhone 13 Pro': 340,
  'iPhone 13 Pro Max': 390,
  'iPhone 14': 350,
  'iPhone 14 Plus': 390,
  'iPhone 14 Pro': 470,
  'iPhone 14 Pro Max': 540,
  'iPhone 15': 460,
  'iPhone 15 Plus': 520,
  'iPhone 15 Pro': 600,
  'iPhone 15 Pro Max': 700,
  'iPhone 16': 540,
  'iPhone 16 Plus': 620,
  'iPhone 16 Pro': 760,
  'iPhone 16 Pro Max': 900,
  'iPhone 17': 620,
  'iPhone 17 Plus': 700,
  'iPhone 17 Pro': 860,
  'iPhone 17 Pro Max': 1020,
}

// Valor objetivo de recepcion (equipo 10/10) por modelo.
// Se escala segun el precio de venta de referencia cargado en la cotizacion.
export const quotationDefaultReceivePrice: Record<string, number> = {
  'iPhone 11': 80,
  'iPhone 11 Pro': 115,
  'iPhone 11 Pro Max': 135,
  'iPhone 12': 130,
  'iPhone 12 Mini': 115,
  'iPhone 12 Pro': 165,
  'iPhone 12 Pro Max': 190,
  'iPhone 13': 200,
  'iPhone 13 Mini': 175,
  'iPhone 13 Pro': 240,
  'iPhone 13 Pro Max': 280,
  'iPhone 14': 250,
  'iPhone 14 Plus': 280,
  'iPhone 14 Pro': 330,
  'iPhone 14 Pro Max': 380,
  'iPhone 15': 320,
  'iPhone 15 Plus': 365,
  'iPhone 15 Pro': 430,
  'iPhone 15 Pro Max': 500,
  'iPhone 16': 380,
  'iPhone 16 Plus': 440,
  'iPhone 16 Pro': 540,
  'iPhone 16 Pro Max': 640,
  'iPhone 17': 440,
  'iPhone 17 Plus': 500,
  'iPhone 17 Pro': 620,
  'iPhone 17 Pro Max': 740,
}

export interface QuotationFaults {
  pantalla: boolean
  bateria: boolean
  faceId: boolean
  camara: boolean
  tapaTrasera: boolean
  botones: boolean
  parlantesMic: boolean
  puertoCarga: boolean
  senal: boolean
  danoAgua: boolean
  noEnciende: boolean
}

export const defaultQuotationFaults: QuotationFaults = {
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
}

const faultWeights: Record<keyof QuotationFaults, number> = {
  pantalla: 0.2,
  bateria: 0.1,
  faceId: 0.15,
  camara: 0.08,
  tapaTrasera: 0.06,
  botones: 0.05,
  parlantesMic: 0.05,
  puertoCarga: 0.07,
  senal: 0.12,
  danoAgua: 0.2,
  noEnciende: 0.35,
}

export function calcQuotation(params: {
  model?: string
  salePrice: number
  batteryPercent: number
  faults: QuotationFaults
}) {
  const salePrice = Math.max(0, Number(params.salePrice) || 0)
  const model = (params.model || '').trim()
  const modelSaleRef = quotationDefaultSalePrice[model] || 0
  const modelReceiveRef = quotationDefaultReceivePrice[model] || 0

  // Base 10/10 orientada por mercado: se escala por modelo para evitar montos bajos.
  const perfectReceiveRaw = modelSaleRef > 0 && modelReceiveRef > 0
    ? (modelReceiveRef * salePrice) / modelSaleRef
    : salePrice * 0.62
  const perfectReceive = Math.min(salePrice, Math.max(0, perfectReceiveRaw))
  let totalDeduction = 0

  for (const key of Object.keys(params.faults) as Array<keyof QuotationFaults>) {
    if (!params.faults[key]) continue
    totalDeduction += perfectReceive * faultWeights[key]
  }

  const batteryPercent = Math.max(0, Math.min(100, Number(params.batteryPercent) || 0))
  // Entre 83% y 100% no hay descuento por salud de bateria.
  if (batteryPercent < 83) {
    const batteryPenaltyRatio = Math.min(0.28, (83 - batteryPercent) * 0.008)
    totalDeduction += perfectReceive * batteryPenaltyRatio
  }

  totalDeduction = Math.min(totalDeduction, perfectReceive)
  const receivePrice = Math.max(0, perfectReceive - totalDeduction)
  const safeReceivePrice = Math.min(receivePrice, salePrice)
  const score = perfectReceive <= 0 ? 0 : Math.max(0, (1 - totalDeduction / perfectReceive) * 10)

  return {
    perfectReceive: Number(perfectReceive.toFixed(2)),
    totalDeduction: Number(totalDeduction.toFixed(2)),
    receivePrice: Number(safeReceivePrice.toFixed(2)),
    score: Number(score.toFixed(1)),
  }
}
