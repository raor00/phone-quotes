import { quotationModels } from '@/lib/quotation-utils'

export interface ParsedSocialQuotation {
  fields: {
    modelo?: string
    gb?: number
    bateria?: number
    faceIdFunciona?: boolean
    historialPiezaCambiada?: boolean
    pantallaCambiada?: boolean
    detallesFisicos?: string
    cajaOriginal?: boolean | null
  }
  warnings: string[]
  missing: string[]
}

function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function parseBoolean(value: string): boolean | null {
  const normalized = normalizeText(value)
  if (!normalized) return null
  if (/\b(si|sí|yes|true|ok|funciona|posee|tiene|incluye|conserva)\b/.test(normalized)) return true
  if (/\b(no|not|false|ninguno|ninguna|sin)\b/.test(normalized)) return false
  return null
}

function modelAlias(value: string) {
  return normalizeText(value)
    .replace(/^iphone\s*/i, '')
    .replace(/^ip\s*hone\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function guessQuotationModel(raw: string): string | null {
  const normalized = modelAlias(raw)
  if (!normalized) return null

  let best: string | null = null
  let bestScore = 0
  for (const model of quotationModels) {
    const candidate = modelAlias(model)
    if (candidate === normalized) return model

    const tokens = candidate.split(' ')
    const score = tokens.reduce((acc, t) => (normalized.includes(t) ? acc + 1 : acc), 0)
    if (score > bestScore) {
      best = model
      bestScore = score
    }
  }
  return bestScore >= 2 ? best : null
}

function extractByLabel(lines: string[], labels: string[]) {
  for (const line of lines) {
    const normalized = normalizeText(line)
    if (!labels.some((label) => normalized.includes(label))) continue
    const parts = line.split(':')
    if (parts.length > 1) return parts.slice(1).join(':').trim()
  }
  return ''
}

export function parseSocialQuotationText(input: string): ParsedSocialQuotation {
  const text = input || ''
  const cleanLines = text
    .split('\n')
    .map((line) => line.replace(/[✅*•]/g, '').trim())
    .filter(Boolean)

  const warnings: string[] = []
  const fields: ParsedSocialQuotation['fields'] = {}

  const modelRaw = extractByLabel(cleanLines, ['modelo'])
  const model = guessQuotationModel(modelRaw || text)
  if (model) {
    fields.modelo = model
  }

  const gbRaw = extractByLabel(cleanLines, ['capacidad de memoria', 'capacidad', 'memoria', '(gb)', 'gb'])
  const gbMatch = (gbRaw || text).match(/(\d{2,4})\s*(gb|tb)/i)
  if (gbMatch) {
    const [, rawValue, unit] = gbMatch
    if (rawValue && unit) {
      const value = Number.parseInt(rawValue, 10)
      fields.gb = unit.toLowerCase() === 'tb' ? value * 1024 : value
    }
  }

  const batteryRaw = extractByLabel(cleanLines, ['porcentaje de bateria', 'porcentaje de batería', 'bateria', 'batería'])
  const batteryMatch = (batteryRaw || text).match(/(\d{1,3})\s*%/)
  if (batteryMatch) {
    const [, rawValue] = batteryMatch
    if (rawValue) {
      const value = Number.parseInt(rawValue, 10)
      if (value >= 0 && value <= 100) fields.bateria = value
    }
  }

  const faceRaw = extractByLabel(cleanLines, ['face id en funcionamiento', 'face id'])
  const faceValue = parseBoolean(faceRaw)
  if (faceValue !== null) fields.faceIdFunciona = faceValue

  const historialRaw = extractByLabel(cleanLines, ['historial de pieza cambiada', 'pieza cambiada'])
  const historialValue = parseBoolean(historialRaw)
  if (historialValue !== null) fields.historialPiezaCambiada = historialValue
  else if (historialRaw) warnings.push('No se pudo interpretar el historial de pieza cambiada. Confirma manualmente si ha sido reparado.')

  const pantallaCambRaw = extractByLabel(cleanLines, ['pantalla cambiada'])
  const pantallaCambValue = parseBoolean(pantallaCambRaw)
  if (pantallaCambValue !== null) fields.pantallaCambiada = pantallaCambValue
  else if (pantallaCambRaw) warnings.push('No se pudo interpretar si la pantalla fue cambiada. Confirma manualmente.')

  const detalleRaw = extractByLabel(cleanLines, ['detalles del equipo', 'golpes o rayones', 'detalles', 'observaciones'])
  if (detalleRaw) fields.detallesFisicos = detalleRaw

  const cajaRaw = extractByLabel(cleanLines, ['posee caja original', 'caja original'])
  const cajaValue = parseBoolean(cajaRaw)
  fields.cajaOriginal = cajaValue
  if (cajaRaw && cajaValue === null) {
    warnings.push('No se pudo interpretar la respuesta de caja original. Marca Si o No manualmente.')
  }

  const detailsNormalized = normalizeText(fields.detallesFisicos || '')
  if (detailsNormalized && /(pantalla rota|pantalla partida|vidrio roto|display roto)/.test(detailsNormalized)) {
    warnings.push('Se detecto posible falla de pantalla por descripcion fisica.')
  }

  const missing: string[] = []
  if (!fields.modelo) missing.push('modelo')
  if (!fields.gb) missing.push('capacidad')
  if (fields.bateria == null) missing.push('bateria')
  if (fields.faceIdFunciona == null) missing.push('face id')
  if (fields.historialPiezaCambiada == null) missing.push('historial de pieza cambiada')
  if (fields.pantallaCambiada == null) missing.push('pantalla cambiada')
  if (fields.cajaOriginal == null) missing.push('caja original')

  return { fields, warnings, missing }
}
