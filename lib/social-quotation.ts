import { parseSocialQuotationText, type ParsedSocialQuotation } from '@/lib/quotation-parser'
import { defaultQuotationFaults, type QuotationFaults } from '@/lib/quotation-utils'

export interface SocialAnalysisResult extends ParsedSocialQuotation {
  faults: QuotationFaults
}

function cloneFaults(base?: QuotationFaults): QuotationFaults {
  return {
    ...(base || defaultQuotationFaults),
  }
}

export function inferFaultsFromDetails(text: string, current?: QuotationFaults): QuotationFaults {
  const normalized = text.toLowerCase()
  const next = cloneFaults(current)

  if (/(pantalla rota|pantalla partida|vidrio roto|display roto|lcd roto|touch roto)/.test(normalized)) {
    next.pantalla = true
  }

  if (/(golpe|golpes|rayon|rayones|abolladura|tapa rota|carcasa rota)/.test(normalized)) {
    next.tapaTrasera = true
  }

  if (/(no enciende|muerto|no prende)/.test(normalized)) {
    next.noEnciende = true
  }

  if (/(mojado|agua|humedad)/.test(normalized)) {
    next.danoAgua = true
  }

  return next
}

export function buildFaultsFromSocialParse(parsed: ParsedSocialQuotation, current?: QuotationFaults): QuotationFaults {
  const next = cloneFaults(current)

  if (parsed.fields.faceIdFunciona === false) {
    next.faceId = true
  }

  return inferFaultsFromDetails(parsed.fields.detallesFisicos || '', next)
}

export function analyzeSocialQuotation(text: string, current?: QuotationFaults): SocialAnalysisResult {
  const parsed = parseSocialQuotationText(text)
  const faults = buildFaultsFromSocialParse(parsed, current)
  const warnings = [...parsed.warnings]

  if (faults.pantalla && !warnings.some((item) => item.toLowerCase().includes('pantalla'))) {
    warnings.push('Se marcó falla de pantalla automáticamente por la descripción del equipo.')
  }

  if (faults.tapaTrasera && !warnings.some((item) => item.toLowerCase().includes('golpe') || item.toLowerCase().includes('fisica'))) {
    warnings.push('Se detectaron detalles físicos que impactan la cotización (golpes/rayones/tapa).')
  }

  return {
    ...parsed,
    warnings,
    faults,
  }
}

export function createSocialAnalysisCacheKey(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
}
