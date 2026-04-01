import type { QuotationRule } from '@/lib/types'
import type { QuotationFaults } from '@/lib/quotation-utils'
import {
  quotationDefaultReceivePrice,
  quotationDefaultSalePrice,
} from '@/lib/quotation-utils'

export interface QuotationAnswers {
  faceIdFunciona?: boolean
  historialPiezaCambiada?: boolean
  pantallaCambiada?: boolean
  cajaOriginal?: boolean | null
  detallesFisicos?: string
}

export interface QuotationRuleBreakdown {
  rule_id?: string | null
  question_key: string
  deduction_type: 'percent' | 'fixed'
  deduction_value: number
  deduction_amount: number
  notes?: string | null
}

export interface QuotationEngineInput {
  model?: string
  salePrice: number
  batteryPercent: number
  faults: QuotationFaults
  answers?: QuotationAnswers
  rules?: QuotationRule[]
}

export interface QuotationEngineResult {
  perfectReceive: number
  totalDeduction: number
  receivePrice: number
  score: number
  breakdown: QuotationRuleBreakdown[]
}

const FALLBACK_RULES: Omit<QuotationRule, 'id' | 'created_at' | 'updated_at'>[] = [
  { active: true, model: '*', question_key: 'fault_pantalla', operator: 'eq', match_value: 'true', deduction_type: 'percent', deduction_value: 0.2, priority: 10, notes: 'Pantalla con falla' },
  { active: true, model: '*', question_key: 'fault_bateria', operator: 'eq', match_value: 'true', deduction_type: 'percent', deduction_value: 0.1, priority: 20, notes: 'Bateria con falla' },
  { active: true, model: '*', question_key: 'fault_faceId', operator: 'eq', match_value: 'true', deduction_type: 'percent', deduction_value: 0.15, priority: 30, notes: 'Face ID con falla' },
  { active: true, model: '*', question_key: 'fault_camara', operator: 'eq', match_value: 'true', deduction_type: 'percent', deduction_value: 0.08, priority: 40, notes: 'Camara con falla' },
  { active: true, model: '*', question_key: 'fault_tapaTrasera', operator: 'eq', match_value: 'true', deduction_type: 'percent', deduction_value: 0.06, priority: 50, notes: 'Tapa trasera con dano' },
  { active: true, model: '*', question_key: 'fault_botones', operator: 'eq', match_value: 'true', deduction_type: 'percent', deduction_value: 0.05, priority: 60, notes: 'Botones con falla' },
  { active: true, model: '*', question_key: 'fault_parlantesMic', operator: 'eq', match_value: 'true', deduction_type: 'percent', deduction_value: 0.05, priority: 70, notes: 'Parlantes/microfono con falla' },
  { active: true, model: '*', question_key: 'fault_puertoCarga', operator: 'eq', match_value: 'true', deduction_type: 'percent', deduction_value: 0.07, priority: 80, notes: 'Puerto de carga con falla' },
  { active: true, model: '*', question_key: 'fault_senal', operator: 'eq', match_value: 'true', deduction_type: 'percent', deduction_value: 0.12, priority: 90, notes: 'Problema de senal' },
  { active: true, model: '*', question_key: 'fault_danoAgua', operator: 'eq', match_value: 'true', deduction_type: 'percent', deduction_value: 0.2, priority: 100, notes: 'Dano por agua' },
  { active: true, model: '*', question_key: 'fault_noEnciende', operator: 'eq', match_value: 'true', deduction_type: 'percent', deduction_value: 0.35, priority: 110, notes: 'Equipo no enciende' },
  { active: true, model: '*', question_key: 'battery_percent', operator: 'lt', match_value: '83', deduction_type: 'percent', deduction_value: 0.008, priority: 120, notes: 'Descuento incremental bajo 83%' },
  { active: true, model: '*', question_key: 'historial_pieza_cambiada', operator: 'eq', match_value: 'true', deduction_type: 'percent', deduction_value: 0.05, priority: 130, notes: 'Historial de pieza cambiada' },
  { active: true, model: '*', question_key: 'pantalla_cambiada', operator: 'eq', match_value: 'true', deduction_type: 'percent', deduction_value: 0.05, priority: 140, notes: 'Pantalla cambiada' },
  { active: true, model: '*', question_key: 'caja_original', operator: 'eq', match_value: 'false', deduction_type: 'fixed', deduction_value: 8, priority: 150, notes: 'Sin caja original' },
]

function normalizeBoolean(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    if (!normalized) return null
    if (['true', '1', 'si', 'sí', 'yes'].includes(normalized)) return true
    if (['false', '0', 'no'].includes(normalized)) return false
  }
  return null
}

function buildContext(input: QuotationEngineInput): Record<string, string | number | boolean | null> {
  return {
    fault_pantalla: input.faults.pantalla,
    fault_bateria: input.faults.bateria,
    fault_faceId: input.faults.faceId,
    fault_camara: input.faults.camara,
    fault_tapaTrasera: input.faults.tapaTrasera,
    fault_botones: input.faults.botones,
    fault_parlantesMic: input.faults.parlantesMic,
    fault_puertoCarga: input.faults.puertoCarga,
    fault_senal: input.faults.senal,
    fault_danoAgua: input.faults.danoAgua,
    fault_noEnciende: input.faults.noEnciende,
    battery_percent: Math.max(0, Math.min(100, Number(input.batteryPercent) || 0)),
    historial_pieza_cambiada: input.answers?.historialPiezaCambiada ?? null,
    pantalla_cambiada: input.answers?.pantallaCambiada ?? null,
    caja_original: input.answers?.cajaOriginal ?? null,
    face_id_funciona: input.answers?.faceIdFunciona ?? null,
  }
}

function ruleMatches(rule: QuotationRule, value: unknown): boolean {
  const operator = rule.operator
  const targetRaw = rule.match_value ?? ''
  const targetNum = Number(targetRaw)
  const valueNum = typeof value === 'number' ? value : Number(value)

  if (operator === 'truthy') return Boolean(value)
  if (operator === 'falsy') return !Boolean(value)

  if (operator === 'contains') {
    return String(value ?? '').toLowerCase().includes(String(targetRaw).toLowerCase())
  }

  if (['lt', 'lte', 'gt', 'gte'].includes(operator)) {
    if (!Number.isFinite(targetNum) || !Number.isFinite(valueNum)) return false
    if (operator === 'lt') return valueNum < targetNum
    if (operator === 'lte') return valueNum <= targetNum
    if (operator === 'gt') return valueNum > targetNum
    return valueNum >= targetNum
  }

  if (operator === 'eq') {
    const targetBool = normalizeBoolean(targetRaw)
    const valueBool = normalizeBoolean(value)
    if (targetBool !== null && valueBool !== null) return targetBool === valueBool
    return String(value ?? '').toLowerCase() === String(targetRaw).toLowerCase()
  }

  return false
}

function resolveBase(model: string, salePrice: number) {
  const modelSaleRef = quotationDefaultSalePrice[model] || 0
  const modelReceiveRef = quotationDefaultReceivePrice[model] || 0
  const perfectReceiveRaw =
    modelSaleRef > 0 && modelReceiveRef > 0
      ? (modelReceiveRef * salePrice) / modelSaleRef
      : salePrice * 0.62
  return Math.min(salePrice, Math.max(0, perfectReceiveRaw))
}

export function calculateQuotationWithRules(input: QuotationEngineInput): QuotationEngineResult {
  const salePrice = Math.max(0, Number(input.salePrice) || 0)
  const model = String(input.model || '').trim()
  const perfectReceive = resolveBase(model, salePrice)
  const context = buildContext(input)
  const rules = (input.rules && input.rules.length > 0
    ? input.rules
    : FALLBACK_RULES.map((r, i) => ({
        ...r,
        id: `fallback-${i}`,
        created_at: new Date(0).toISOString(),
        updated_at: new Date(0).toISOString(),
      }))
  )
    .filter((r) => r.active && (r.model === '*' || r.model === model))
    .sort((a, b) => a.priority - b.priority)

  const breakdown: QuotationRuleBreakdown[] = []
  let totalDeduction = 0

  for (const rule of rules) {
    const value = context[rule.question_key]
    if (!ruleMatches(rule, value)) continue

    let amount = 0
    if (
      rule.question_key === 'battery_percent' &&
      rule.operator === 'lt' &&
      Number.isFinite(Number(rule.match_value)) &&
      typeof value === 'number'
    ) {
      const threshold = Number(rule.match_value)
      const delta = Math.max(0, threshold - value)
      if (rule.deduction_type === 'percent') {
        amount = perfectReceive * rule.deduction_value * delta
      } else {
        amount = rule.deduction_value * delta
      }
    } else {
      amount =
        rule.deduction_type === 'percent'
          ? perfectReceive * rule.deduction_value
          : rule.deduction_value
    }

    if (amount <= 0) continue
    totalDeduction += amount
    breakdown.push({
      rule_id: rule.id,
      question_key: rule.question_key,
      deduction_type: rule.deduction_type,
      deduction_value: rule.deduction_value,
      deduction_amount: Number(amount.toFixed(2)),
      notes: rule.notes,
    })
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
    breakdown,
  }
}
