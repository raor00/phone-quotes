import type { QuotationRecordDto } from '@/lib/api/contracts'
import type { Database, Json } from '@/lib/supabase/schema.types'

type QuotationRow = Database['public']['Tables']['quotations']['Row']
type StoreRow = Database['public']['Tables']['stores']['Row']

type QuotationRowWithStore = QuotationRow & {
  stores?: Pick<StoreRow, 'name'> | null
}

function toRecord(value: Json): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {}
  }

  return value as Record<string, unknown>
}

export function mapQuotationRow(row: QuotationRowWithStore): QuotationRecordDto {
  return {
    id: row.id,
    fecha: row.fecha,
    cliente_nombre: row.cliente_nombre,
    cliente_cedula: row.cliente_cedula,
    vendedor_nombre: row.vendedor_nombre,
    tienda: row.stores?.name ?? row.store_id,
    imei: row.imei,
    modelo: row.modelo,
    gb: row.gb,
    bateria: row.bateria,
    precio_venta_referencia: row.precio_venta_referencia,
    precio_recepcion: row.precio_recepcion,
    puntaje: row.puntaje,
    detalles: toRecord(row.detalles),
    observaciones: row.observaciones,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}
