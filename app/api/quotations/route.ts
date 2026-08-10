import { NextResponse } from 'next/server'
import { ZodError } from 'zod'
import {
  createQuotationResponseSchema,
  listQuotationsQuerySchema,
  listQuotationsResponseSchema,
  saveQuotationRequestSchema,
} from '@/lib/api/contracts'
import { mapQuotationRow } from '@/lib/api/mappers'
import { getSessionUser } from '@/lib/server-session'
import type { Database, Json } from '@/lib/supabase/schema.types'

type QuotationInsert = Database['public']['Tables']['quotations']['Insert']

function unauthorized() {
  return NextResponse.json(
    { error: { code: 'UNAUTHORIZED', message: 'No autorizado' } },
    { status: 401 }
  )
}

export async function GET(request: Request) {
  const { supabase, user } = await getSessionUser()
  if (!supabase || !user) {
    return unauthorized()
  }

  try {
    const searchParams = new URL(request.url).searchParams
    const query = listQuotationsQuerySchema.parse({
      limit: searchParams.get('limit') ?? undefined,
    })

    let dbQuery = supabase
      .from('quotations')
      .select('id, store_id, fecha, cliente_nombre, cliente_cedula, vendedor_nombre, imei, modelo, gb, bateria, precio_venta_referencia, precio_recepcion, puntaje, detalles, observaciones, created_at, updated_at, stores(name)')
      .order('created_at', { ascending: false })
      .limit(query.limit)

    if (user.role === 'vendedor' && user.tienda_asignada_id) {
      dbQuery = dbQuery.eq('store_id', user.tienda_asignada_id)
    }

    const { data, error } = await dbQuery

    if (error) {
      return NextResponse.json(
        { error: { code: 'DB_ERROR', message: error.message } },
        { status: 500 }
      )
    }

    const quotations = (data ?? []).map((row) => mapQuotationRow(row as Parameters<typeof mapQuotationRow>[0]))
    const response = listQuotationsResponseSchema.parse({ quotations })

    return NextResponse.json(response)
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Parámetros inválidos para listar cotizaciones',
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

export async function POST(request: Request) {
  const { supabase, user } = await getSessionUser()
  if (!supabase || !user) {
    return unauthorized()
  }

  try {
    const rawBody = await request.json().catch(() => ({}))
    const payload = saveQuotationRequestSchema.parse(rawBody)

    if (!user.tienda_asignada_id) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'El usuario no tiene una tienda asignada para guardar cotizaciones',
          },
        },
        { status: 400 }
      )
    }

    const insertPayload: QuotationInsert = {
      operator_id: user.id,
      store_id: user.tienda_asignada_id,
      fecha: payload.fecha,
      cliente_nombre: payload.cliente_nombre,
      cliente_cedula: payload.cliente_cedula,
      vendedor_nombre: payload.vendedor_nombre,
      imei: payload.imei,
      modelo: payload.modelo,
      gb: payload.gb,
      bateria: payload.bateria,
      precio_venta_referencia: payload.precio_venta_referencia,
      precio_recepcion: payload.precio_recepcion,
      puntaje: payload.puntaje,
      detalles: payload.detalles as Json,
      observaciones: payload.observaciones ?? null,
    }

    const { data, error } = await supabase
      .from('quotations')
      .insert(insertPayload)
      .select('id, store_id, fecha, cliente_nombre, cliente_cedula, vendedor_nombre, imei, modelo, gb, bateria, precio_venta_referencia, precio_recepcion, puntaje, detalles, observaciones, created_at, updated_at, stores(name)')
      .single()

    if (error || !data) {
      return NextResponse.json(
        {
          error: {
            code: 'DB_ERROR',
            message: error?.message || 'No se pudo guardar la cotización',
          },
        },
        { status: 500 }
      )
    }

    const quotation = mapQuotationRow(data as Parameters<typeof mapQuotationRow>[0])
    const response = createQuotationResponseSchema.parse({
      quotationId: quotation.id,
      quotation,
    })

    return NextResponse.json(response, { status: 201 })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Datos inválidos para guardar la cotización',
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
