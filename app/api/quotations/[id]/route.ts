import { NextResponse } from 'next/server'
import { ZodError, z } from 'zod'
import { loadQuotationResponseSchema, updateQuotationRequestSchema } from '@/lib/api/contracts'
import { mapQuotationRow } from '@/lib/api/mappers'
import { getSessionUser } from '@/lib/server-session'
import type { Database, Json } from '@/lib/supabase/schema.types'

type QuotationUpdate = Database['public']['Tables']['quotations']['Update']

const paramsSchema = z.object({
  id: z.string().uuid('Identificador de cotización inválido'),
})

function unauthorized() {
  return NextResponse.json(
    { error: { code: 'UNAUTHORIZED', message: 'No autorizado' } },
    { status: 401 }
  )
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { supabase, user } = await getSessionUser()
  if (!supabase || !user) {
    return unauthorized()
  }

  try {
    const params = paramsSchema.parse(await context.params)

    let query = supabase
      .from('quotations')
      .select('id, store_id, fecha, cliente_nombre, cliente_cedula, vendedor_nombre, imei, modelo, gb, bateria, precio_venta_referencia, precio_recepcion, puntaje, detalles, observaciones, created_at, updated_at, stores(name)')
      .eq('id', params.id)

    if (user.role === 'vendedor' && user.tienda_asignada_id) {
      query = query.eq('store_id', user.tienda_asignada_id)
    }

    const { data, error } = await query.maybeSingle()

    if (error) {
      return NextResponse.json(
        { error: { code: 'DB_ERROR', message: error.message } },
        { status: 500 }
      )
    }

    if (!data) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Cotización no encontrada' } },
        { status: 404 }
      )
    }

    const response = loadQuotationResponseSchema.parse({
      quotation: mapQuotationRow(data as Parameters<typeof mapQuotationRow>[0]),
    })

    return NextResponse.json(response)
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Identificador de cotización inválido',
            fieldErrors: error.flatten().fieldErrors,
          },
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Error interno',
        },
      },
      { status: 500 }
    )
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { supabase, user } = await getSessionUser()
  if (!supabase || !user) {
    return unauthorized()
  }

  try {
    const params = paramsSchema.parse(await context.params)
    const rawBody = await request.json().catch(() => ({}))
    const payload = updateQuotationRequestSchema.parse(rawBody)

    const updatePayload: QuotationUpdate = {}
    if (payload.fecha !== undefined) updatePayload.fecha = payload.fecha
    if (payload.cliente_nombre !== undefined) updatePayload.cliente_nombre = payload.cliente_nombre
    if (payload.cliente_cedula !== undefined) updatePayload.cliente_cedula = payload.cliente_cedula
    if (payload.vendedor_nombre !== undefined) updatePayload.vendedor_nombre = payload.vendedor_nombre
    if (payload.imei !== undefined) updatePayload.imei = payload.imei
    if (payload.modelo !== undefined) updatePayload.modelo = payload.modelo
    if (payload.gb !== undefined) updatePayload.gb = payload.gb
    if (payload.bateria !== undefined) updatePayload.bateria = payload.bateria
    if (payload.precio_venta_referencia !== undefined) updatePayload.precio_venta_referencia = payload.precio_venta_referencia
    if (payload.precio_recepcion !== undefined) updatePayload.precio_recepcion = payload.precio_recepcion
    if (payload.puntaje !== undefined) updatePayload.puntaje = payload.puntaje
    if (payload.detalles !== undefined) updatePayload.detalles = payload.detalles as Json
    if (payload.observaciones !== undefined) updatePayload.observaciones = payload.observaciones

    let query = supabase
      .from('quotations')
      .update(updatePayload)
      .eq('id', params.id)

    if (user.role === 'vendedor' && user.tienda_asignada_id) {
      query = query.eq('store_id', user.tienda_asignada_id)
    }

    const { data, error } = await query
      .select('id, store_id, fecha, cliente_nombre, cliente_cedula, vendedor_nombre, imei, modelo, gb, bateria, precio_venta_referencia, precio_recepcion, puntaje, detalles, observaciones, created_at, updated_at, stores(name)')
      .maybeSingle()

    if (error) {
      return NextResponse.json(
        { error: { code: 'DB_ERROR', message: error.message } },
        { status: 500 }
      )
    }

    if (!data) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Cotización no encontrada' } },
        { status: 404 }
      )
    }

    const response = loadQuotationResponseSchema.parse({
      quotation: mapQuotationRow(data as Parameters<typeof mapQuotationRow>[0]),
    })

    return NextResponse.json(response)
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Datos inválidos para actualizar la cotización',
            fieldErrors: error.flatten().fieldErrors,
          },
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Error interno',
        },
      },
      { status: 500 }
    )
  }
}
