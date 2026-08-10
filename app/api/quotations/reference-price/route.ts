import { NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { referencePriceQuerySchema, referencePriceResponseSchema } from '@/lib/api/contracts'
import { getSessionUser } from '@/lib/server-session'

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
    const query = referencePriceQuerySchema.parse({
      model: searchParams.get('model') ?? '',
      gb: searchParams.get('gb') ?? undefined,
      storeId: searchParams.get('storeId') ?? undefined,
    })

    let dbQuery = supabase
      .from('products')
      .select('precio_venta')
      .eq('modelo', query.model)
      .limit(100)

    if (typeof query.gb === 'number') {
      dbQuery = dbQuery.eq('gb', query.gb)
    }

    if (user.role === 'vendedor' && user.tienda_asignada_id) {
      dbQuery = dbQuery.eq('tienda', user.tienda_asignada_id)
    } else if (query.storeId) {
      dbQuery = dbQuery.eq('tienda', query.storeId)
    }

    const { data, error } = await dbQuery

    if (error) {
      return NextResponse.json(
        { error: { code: 'DB_ERROR', message: error.message } },
        { status: 500 }
      )
    }

    const prices = (data ?? [])
      .map((item) => Number(item.precio_venta))
      .filter((price) => Number.isFinite(price) && price > 0)

    const averagePrice = prices.length > 0
      ? prices.reduce((sum, price) => sum + price, 0) / prices.length
      : null

    const response = referencePriceResponseSchema.parse({
      model: query.model,
      gb: query.gb ?? null,
      averagePrice,
      sampleSize: prices.length,
    })

    return NextResponse.json(response)
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Parámetros inválidos para precio de referencia',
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
