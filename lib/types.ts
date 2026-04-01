export interface Quotation {
  id: string
  fecha: string
  cliente_nombre: string
  cliente_cedula: string
  vendedor_nombre: string
  tienda: string
  imei: string
  modelo: string
  gb: number
  bateria: number
  precio_venta_referencia: number
  precio_recepcion: number
  puntaje: number
  detalles: {
    fallas?: Record<string, boolean>
    answers?: Record<string, string | number | boolean | null>
    rule_breakdown?: Array<{
      rule_id?: string | null
      question_key: string
      deduction_type: 'percent' | 'fixed'
      deduction_value: number
      deduction_amount: number
      notes?: string | null
    }>
    precio_base_recepcion?: number
    descuento_total?: number
    [key: string]: unknown
  }
  observaciones: string | null
  created_at: string
}

export interface QuotationRule {
  id: string
  active: boolean
  model: string
  question_key: string
  operator: 'eq' | 'lt' | 'lte' | 'gt' | 'gte' | 'contains' | 'truthy' | 'falsy'
  match_value: string | null
  deduction_type: 'percent' | 'fixed'
  deduction_value: number
  priority: number
  notes: string | null
  created_at: string
  updated_at: string
}

export interface QuotationImageAsset {
  id: string
  model: string
  question_key: string
  asset_path: string
  active: boolean
  created_at: string
  updated_at: string
}
